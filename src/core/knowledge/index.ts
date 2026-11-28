import { COURSES } from './courses';
import { ENTRIES } from './entries';
import { TRADES } from './trades';
import type { Course, KnowledgeEntry, TradeGuide } from './types';

export { COURSES, ENTRIES, TRADES };
export type { Course, KnowledgeEntry, TradeGuide };

/** Normaliza texto en español: minúsculas, sin acentos ni signos. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(
  'el la los las un una unos unas de del al a en y o que es por para con sin como se me mi tu te lo le su sus mas muy esto esta este eso esa ese hay quiero aprender saber sobre cual cuales donde cuando porque por que puedo hacer'.split(
    ' ',
  ),
);

export function tokens(s: string): string[] {
  return norm(s)
    .split(' ')
    .filter((t) => t.length > 2 && !STOP.has(t));
}

const byId = new Map(ENTRIES.map((e) => [e.id, e]));
const courseById = new Map(COURSES.map((c) => [c.id, c]));

export function entry(id: string): KnowledgeEntry | undefined {
  return byId.get(id);
}

export function course(id: string): Course | undefined {
  return courseById.get(id);
}

export type SearchHit =
  | { kind: 'entry'; score: number; item: KnowledgeEntry }
  | { kind: 'course'; score: number; item: Course }
  | { kind: 'trade'; score: number; item: TradeGuide };

function scoreText(q: string[], title: string, extra: string[], body: string): number {
  const t = norm(title);
  const ex = extra.map(norm);
  const b = norm(body);
  let s = 0;
  for (const tok of q) {
    const stem = tok.length > 5 ? tok.slice(0, tok.length - 2) : tok;
    if (t.includes(stem)) s += 5;
    if (ex.some((k) => k.includes(stem) || stem.includes(k))) s += 4;
    if (b.includes(stem)) s += 1;
  }
  return s;
}

/** Búsqueda por palabras clave en entradas, cursos y oficios. */
export function search(query: string, limit = 8): SearchHit[] {
  const q = tokens(query);
  if (q.length === 0) return [];
  const hits: SearchHit[] = [];
  for (const e of ENTRIES) {
    const s = scoreText(q, e.title, e.keywords ?? [], `${e.short} ${e.basic}`);
    if (s > 0) hits.push({ kind: 'entry', score: s, item: e });
  }
  for (const c of COURSES) {
    const s = scoreText(q, c.title, c.keywords ?? [], c.summary);
    if (s > 0) hits.push({ kind: 'course', score: s + 1, item: c });
  }
  for (const t of TRADES) {
    const s = scoreText(q, t.name, t.aliases, t.summary);
    if (s > 0) hits.push({ kind: 'trade', score: s, item: t });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function findTrade(query: string): TradeGuide | undefined {
  const n = norm(query);
  const direct = TRADES.find((t) => t.aliases.some((a) => n.includes(norm(a))) || n.includes(norm(t.name)));
  if (direct) return direct;
  const hit = search(query).find((h) => h.kind === 'trade' && h.score >= 4);
  return hit?.kind === 'trade' ? hit.item : undefined;
}

/**
 * Guía genérica para un oficio no curado. Es honesta: indica que es un marco
 * general sin contenido revisado y qué haría falta para profundizar.
 */
export function genericTradeGuide(name: string): TradeGuide {
  const clean = name.trim().replace(/^(ser|un|una)\s+/i, '');
  return {
    id: 'generic_' + norm(clean).replace(/\s/g, '_'),
    name: clean.charAt(0).toUpperCase() + clean.slice(1),
    aliases: [],
    difficulty: 3,
    summary: `Guía general para empezar a aprender "${clean}". VITA aún no tiene contenido revisado para este oficio: usa este marco y conecta un modelo de IA para una guía detallada.`,
    whatTheyDo: ['Identifica qué problema resuelve este oficio y para quién.', 'Observa a una persona experimentada trabajar (en persona o en video).'],
    tools: [{ name: 'Lista de herramientas', what: 'Anota cada herramienta que veas, su nombre y para qué sirve.' }],
    concepts: [{ name: 'Fundamentos', what: 'Pregunta cuáles son las 3–5 ideas básicas que todo principiante debe entender.' }],
    roadmap: [
      { stage: 'Explorar', goals: ['Vocabulario básico', 'Riesgos principales', 'Herramientas'] },
      { stage: 'Practicar', goals: ['Ejercicios simples y supervisados', 'Repetición con retroalimentación'] },
      { stage: 'Certificar', goals: ['Buscar el estándar de competencia o el título que se exige'] },
    ],
    safety: ['Antes de practicar, identifica qué puede lastimarte a ti o a otros y cómo evitarlo.'],
    realWorld:
      'Consulta si existe un estándar de competencia del CONOCER, cursos en centros de capacitación para el trabajo, o si es una profesión que requiere título y cédula.',
    generated: true,
  };
}
