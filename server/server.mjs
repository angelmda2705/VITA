/**
 * Servidor de VITA.
 *  - Sirve la aplicación compilada (dist/).
 *  - Guarda y recupera partidas (server/data/).
 *  - Proxy de IA: las credenciales viven SOLO aquí (variable ANTHROPIC_API_KEY). El navegador
 *    nunca las ve. Si no hay credenciales, la app usa el instructor local basado en reglas.
 *
 * Uso: npm run build && npm start   (PORT=8787 por defecto)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const DIST = path.join(ROOT, 'dist');
const DATA = path.join(here, 'data');
const PORT = Number(process.env.PORT || 8787);
const MODEL = process.env.VITA_MODEL || 'claude-opus-5-5';
const HAS_CREDS = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) && process.env.VITA_AI !== '0';

let client = null;
if (HAS_CREDS) {
  try {
    client = new Anthropic();
  } catch (e) {
    console.warn('[VITA] No se pudo crear el cliente de IA:', e.message);
  }
}

fs.mkdirSync(DATA, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('Cuerpo demasiado grande'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

// Límite simple de peticiones de IA por IP (30 por minuto).
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 30;
}

/** Llamada al modelo con fallback del lado del servidor y manejo de rechazos. */
async function ask({ system, user, effort = 'low', maxTokens = 4000 }) {
  if (!client) throw new Error('IA no configurada');
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort },
    system,
    messages: [{ role: 'user', content: user }],
  });
  if (response.stop_reason === 'refusal') throw new Error('La solicitud fue rechazada por las políticas del modelo.');
  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
  if (!text) throw new Error('Respuesta vacía');
  return { text, model: response.model };
}

function extractJson(text) {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try {
    return JSON.parse(text.slice(a, b + 1));
  } catch {
    return null;
  }
}

const INSTRUCTOR_SYSTEM = `Eres el instructor de VITA (Virtual Interactive Training Atlas), un mundo 3D educativo donde la gente aprende oficios practicando en simulaciones.

Reglas obligatorias:
- La fuente de verdad es el CONTEXTO en JSON que recibes. "recentActions" es el registro autoritativo de lo que el usuario hizo: nunca afirmes que hizo algo que no aparezca ahí.
- Si te preguntan por qué algo no funciona, usa los campos "why" de las acciones bloqueadas del contexto y "activity.halted". No inventes otras causas.
- No inventes consecuencias físicas ni estados del mundo. Distingue con claridad entre "según la simulación" (solo lo que está en el contexto) y "en la vida real, en general".
- Solo recomienda acciones que existan en el contexto. No puedes cambiar el estado del mundo.
- En modo "Desafío" no reveles el siguiente paso; si piden ayuda, da una pista conceptual breve.
- Adapta el lenguaje al nivel indicado en "level" (básico, intermedio o avanzado).
- Responde en español de México, claro y amable, en menos de 140 palabras salvo que pidan una explicación detallada.
- En temas de riesgo (electricidad de red, gas, primeros auxilios, vehículos) señala límites y recomienda capacitación acreditada. VITA es una simulación educativa y no sustituye manuales ni cursos certificados.`;

const MISSION_SYSTEM = `Eres el generador de misiones de VITA. Conviertes una petición de aprendizaje en una misión ejecutable SOLO con los objetos y acciones del CATÁLOGO.

Devuelve ÚNICAMENTE un objeto JSON (sin texto adicional) con esta forma:
{
  "title": string, "skill": string, "domain": "auto"|"cocina"|"motor"|"bici"|"hogar"|"compras"|"fabrica"|"auxilios"|"electronica"|"negocios"|"general",
  "scene": string (id de escenario del catálogo),
  "summary": string, "objective": string, "prerequisites": string[], "difficulty": 1|2|3,
  "steps": [{ "id": string, "title": string, "instruction": string, "why": string, "hints": string[], "target": string (id EXACTO de objeto), "action": string (id EXACTO de acción de ese objeto), "count"?: number }],
  "quiz": [{ "q": string, "options": string[], "answer": number, "explain": string }],
  "commonErrors": [{ "title": string, "explain": string }],
  "missing": string[]
}

Reglas:
- Usa exclusivamente ids de objetos y acciones del catálogo. No inventes objetos, acciones ni escenarios.
- La secuencia debe poder ejecutarse en orden con las reglas físicas: abre contenedores antes de tomar lo que contienen, toma una herramienta antes de usarla, respeta las reglas de seguridad indicadas.
- Todos los pasos deben ocurrir en un solo escenario.
- Si la petición no se puede simular con el catálogo, devuelve "steps": [] y en "missing" lista los objetos o acciones que harían falta; en "summary" propone una alternativa posible con el catálogo.
- Escribe en español de México. Entre 3 y 15 pasos. 1 a 3 preguntas de comprobación.`;

const TRADE_SYSTEM = `Eres el Atlas de Oficios de VITA. Explicas cualquier trabajo u oficio, de cualquier dificultad, a alguien que empieza desde cero, en español de México.

Devuelve ÚNICAMENTE un objeto JSON con esta forma:
{ "name": string, "difficulty": 1-5, "summary": string,
  "whatTheyDo": string[], "tools": [{"name": string, "what": string}], "concepts": [{"name": string, "what": string}],
  "roadmap": [{"stage": string, "goals": string[]}], "safety": string[], "realWorld": string }

Reglas: sé concreto y honesto. En "realWorld" explica cómo se aprende y certifica en la vida real (por ejemplo estándares de competencia, escuelas, títulos o licencias) sin inventar instituciones específicas si no estás seguro. Para oficios peligrosos o regulados (medicina, electricidad, aviación, gas) deja claro que se requiere formación acreditada y supervisión.`;

async function handleApi(req, res, url) {
  const ip = req.socket.remoteAddress || 'x';
  if (url.pathname === '/api/health') return send(res, 200, { ok: true, ai: !!client, model: client ? MODEL : null });

  const saveMatch = url.pathname.match(/^\/api\/save\/([a-z0-9_-]{1,32})$/i);
  if (saveMatch) {
    const file = path.join(DATA, `save-${saveMatch[1]}.json`);
    if (req.method === 'GET') {
      if (!fs.existsSync(file)) return send(res, 404, { error: 'Sin partida' });
      return send(res, 200, fs.readFileSync(file, 'utf8'));
    }
    if (req.method === 'PUT') {
      const body = await readBody(req, 8_000_000);
      fs.writeFileSync(file, JSON.stringify(body));
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'Método no permitido' });
  }

  if (req.method !== 'POST') return send(res, 404, { error: 'No encontrado' });
  if (!client) return send(res, 503, { error: 'IA no configurada en el servidor. Se usa el instructor local.' });
  if (rateLimited(ip)) return send(res, 429, { error: 'Demasiadas solicitudes; espera un minuto.' });
  const body = await readBody(req);

  try {
    if (url.pathname === '/api/instructor') {
      const q = String(body.question || '').slice(0, 1200);
      const ctx = JSON.stringify(body.context || {}).slice(0, 30_000);
      const { text, model } = await ask({ system: INSTRUCTOR_SYSTEM, user: `CONTEXTO:\n${ctx}\n\nPREGUNTA DEL USUARIO:\n${q}`, effort: 'low', maxTokens: 4000 });
      return send(res, 200, { text, model });
    }
    if (url.pathname === '/api/generate-mission') {
      const request = String(body.request || '').slice(0, 600);
      const catalog = String(body.catalog || '').slice(0, 60_000);
      const rules = String(body.rules || '').slice(0, 8_000);
      const prior = Array.isArray(body.errors) && body.errors.length ? `\n\nTu intento anterior tenía estos errores de validación; corrígelos:\n- ${body.errors.slice(0, 20).join('\n- ')}` : '';
      const { text, model } = await ask({
        system: MISSION_SYSTEM,
        user: `CATÁLOGO DE ESCENARIOS, OBJETOS Y ACCIONES:\n${catalog}\n\nREGLAS DE SEGURIDAD DE CADA ESCENARIO:\n${rules}\n\nPETICIÓN: ${request}${prior}`,
        effort: 'medium',
        maxTokens: 16000,
      });
      return send(res, 200, { mission: extractJson(text), model });
    }
    if (url.pathname === '/api/trade-guide') {
      const name = String(body.name || '').slice(0, 120);
      const { text, model } = await ask({ system: TRADE_SYSTEM, user: `Oficio o trabajo: ${name}`, effort: 'low', maxTokens: 8000 });
      return send(res, 200, { guide: extractJson(text), model });
    }
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'Límite de la API alcanzado; intenta más tarde.' });
    if (e instanceof Anthropic.AuthenticationError) return send(res, 503, { error: 'Credenciales de IA inválidas en el servidor.' });
    if (e instanceof Anthropic.APIError) return send(res, 502, { error: `Error de la API (${e.status}).` });
    return send(res, 502, { error: e.message || 'Error de IA' });
  }
  return send(res, 404, { error: 'No encontrado' });
}

function serveStatic(req, res, url) {
  let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = path.join(DIST, p);
  if (!file.startsWith(DIST)) return send(res, 403, 'Prohibido', 'text/plain');
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  if (!fs.existsSync(file)) return send(res, 404, 'Compila primero con "npm run build".', 'text/plain; charset=utf-8');
  const ext = path.extname(file);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    send(res, 400, { error: e.message });
  }
});

server.listen(PORT, () => {
  console.log(`[VITA] http://localhost:${PORT}  ·  IA: ${client ? `activada (${MODEL})` : 'no configurada (instructor local)'}`);
});
