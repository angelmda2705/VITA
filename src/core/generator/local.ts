import type { ActivityDef } from '../activities/types';
import { norm, tokens } from '../knowledge';
import type { Catalog } from './catalog';
import type { MissionSpec } from './schema';
import { TEMPLATES } from './templates';

export interface LocalGenResult {
  skill: string;
  spec?: MissionSpec;
  existing: ActivityDef[];
  unsupported?: { reason: string; missing: string[]; alternatives: string[] };
}

const DOMAIN_WORDS: Record<string, string[]> = {
  auto: ['llanta', 'rueda', 'neumatico', 'gato', 'birlo', 'auto', 'carro', 'coche', 'vehiculo', 'mecanica', 'ponchada'],
  cocina: ['huevo', 'cocinar', 'receta', 'desayuno', 'cocina', 'picar', 'cortar', 'sarten', 'freir', 'guisar'],
  motor: ['motor', 'piston', 'ciguenal', 'culata', 'cilindro', 'ensamblar motor', 'construir motor'],
  bici: ['bicicleta', 'bici', 'cadena', 'camara', 'parche', 'pedal'],
  hogar: ['fuga', 'lavabo', 'grifo', 'plomeria', 'empaque', 'gotea', 'casa'],
  compras: ['super', 'supermercado', 'compras', 'despensa', 'mandado', 'precios'],
  fabrica: ['calidad', 'fabrica', 'produccion', 'defectos', 'linea'],
  auxilios: ['rcp', 'primeros auxilios', 'desmayo', 'emergencia', 'reanimacion', 'infarto'],
  electronica: ['led', 'circuito', 'resistencia', 'electronica', 'protoboard', 'multimetro'],
  negocios: ['negociar', 'vender', 'cotizar', 'cliente', 'negocio', 'presupuesto de reparacion'],
};

/** Detecta la habilidad solicitada en lenguaje natural. */
export function detectSkill(request: string): { skill: string; domain: string | null } {
  const n = norm(request);
  const skill = n
    .replace(/^(quiero|me gustaria|ensename a|enseñame a|como|necesito|deseo)\s+/, '')
    .replace(/^(aprender a|aprender|saber)\s+/, '')
    .trim();
  let best: { d: string; s: number } | null = null;
  for (const [d, words] of Object.entries(DOMAIN_WORDS)) {
    const s = words.filter((wd) => n.includes(norm(wd))).length;
    if (s > 0 && (!best || s > best.s)) best = { d, s };
  }
  return { skill: skill || request, domain: best?.d ?? null };
}

/**
 * Generador local: elige la plantilla compatible más cercana. Si la habilidad no se
 * puede simular con los componentes existentes, lo dice y ofrece alternativas.
 */
export function generateLocal(request: string, cat: Catalog, activities: ActivityDef[]): LocalGenResult {
  const { skill, domain } = detectSkill(request);
  const toks = tokens(request);
  const existing = domain ? activities.filter((a) => a.domain === domain) : [];
  const availableScenes = new Set(cat.scenes.map((s) => s.id));

  let best: { t: (typeof TEMPLATES)[number]; s: number } | null = null;
  for (const t of TEMPLATES) {
    if (!availableScenes.has(t.spec.scene)) continue;
    let s = 0;
    for (const tok of toks) if (t.keywords.some((k) => norm(k).includes(tok.slice(0, 5)) || tok.includes(norm(k)))) s += 2;
    if (domain && t.spec.domain === domain) s += 1;
    if (s > 1 && (!best || s > best.s)) best = { t, s };
  }
  if (best) return { skill, spec: structuredClone(best.t.spec), existing };

  if (existing.length) return { skill, existing };

  // Sin cobertura: explicar la limitación y ofrecer alternativas.
  const objNames = new Set(cat.scenes.flatMap((s) => s.objects.map((o) => norm(o.name))));
  const missing = toks.filter((t) => t.length > 3 && ![...objNames].some((n) => n.includes(t.slice(0, 5))));
  return {
    skill,
    existing: [],
    unsupported: {
      reason: domain
        ? `Reconozco el tema (${domain}), pero aún no existen en VITA los objetos y reglas necesarios para simularlo.`
        : 'No encontré objetos ni reglas en VITA que permitan simular esta habilidad de forma fiel.',
      missing: missing.slice(0, 6),
      alternatives: activities.slice(0, 4).map((a) => a.title),
    },
  };
}
