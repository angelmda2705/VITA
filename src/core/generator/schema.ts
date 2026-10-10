/**
 * Esquema de misiones generadas. La IA (o el generador local) SOLO puede producir
 * datos con esta forma; nunca código. Todo se valida antes de habilitarse.
 */
import type { Catalog } from './catalog';

export interface MissionStepSpec {
  id: string;
  title: string;
  instruction: string;
  why: string;
  hints: string[];
  target: string;
  action: string;
  count?: number;
  after?: string[];
}

export interface MissionSpec {
  title: string;
  skill: string;
  domain: string;
  scene: string;
  summary: string;
  objective: string;
  prerequisites: string[];
  difficulty: 1 | 2 | 3;
  steps: MissionStepSpec[];
  quiz: { q: string; options: string[]; answer: number; explain: string }[];
  commonErrors: { title: string; explain: string }[];
  /** Objetos o acciones que harían falta y no existen en VITA. */
  missing?: string[];
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  spec?: MissionSpec;
}

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40) || 'paso';

/** Valida y sanea un objeto desconocido (por ejemplo, la respuesta JSON de una IA). */
export function validateMission(raw: unknown, cat: Catalog): ValidationResult {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, issues: [{ path: '$', message: 'La misión debe ser un objeto JSON.' }] };
  const r = raw as Record<string, unknown>;

  const title = str(r.title, 80);
  if (!title) add('title', 'Falta el título.');
  const scene = str(r.scene, 40);
  const sceneCat = scene ? cat.scenes.find((s) => s.id === scene) : undefined;
  if (!sceneCat) add('scene', `Escenario desconocido: ${String(r.scene)}. Disponibles: ${cat.scenes.map((s) => s.id).join(', ')}.`);
  const diffN = Number(r.difficulty);
  const difficulty = (diffN === 1 || diffN === 2 || diffN === 3 ? diffN : 1) as 1 | 2 | 3;

  const rawSteps = arr(r.steps);
  if (rawSteps.length < 2) add('steps', 'Se necesitan al menos 2 pasos.');
  if (rawSteps.length > 20) add('steps', 'Máximo 20 pasos.');
  const steps: MissionStepSpec[] = [];
  const ids = new Set<string>();
  rawSteps.slice(0, 20).forEach((s, i) => {
    const p = `steps[${i}]`;
    if (!s || typeof s !== 'object') {
      add(p, 'Paso inválido.');
      return;
    }
    const o = s as Record<string, unknown>;
    let id = slug(String(o.id ?? o.title ?? `paso_${i + 1}`));
    while (ids.has(id)) id += '_b';
    ids.add(id);
    const st = str(o.title, 80);
    const target = str(o.target, 60);
    const action = str(o.action, 40);
    if (!st) add(`${p}.title`, 'Falta el título del paso.');
    if (!target) add(`${p}.target`, 'Falta el objeto destino.');
    if (!action) add(`${p}.action`, 'Falta la acción.');
    if (target && sceneCat) {
      const obj = sceneCat.objects.find((x) => x.id === target);
      if (!obj) add(`${p}.target`, `El objeto "${target}" no existe en ${sceneCat.id}.`);
      else if (action && !obj.actions.some((a) => a.id === action))
        add(`${p}.action`, `"${obj.name}" no admite la acción "${action}". Permitidas: ${obj.actions.map((a) => a.id).join(', ')}.`);
    }
    const count = o.count === undefined ? undefined : Math.max(1, Math.min(10, Math.round(Number(o.count)) || 1));
    const after = arr(o.after)
      .map((x) => slug(String(x)))
      .filter((x) => ids.has(x) && x !== id);
    steps.push({
      id,
      title: st ?? `Paso ${i + 1}`,
      instruction: str(o.instruction, 400) ?? st ?? '',
      why: str(o.why, 400) ?? 'Paso necesario del procedimiento.',
      hints: arr(o.hints)
        .map((h) => str(h, 200))
        .filter((h): h is string => !!h)
        .slice(0, 4),
      target: target ?? '',
      action: action ?? '',
      count,
      after,
    });
  });
  for (const s of steps) if (s.hints.length === 0) s.hints = [s.instruction];

  const quiz = arr(r.quiz)
    .slice(0, 5)
    .map((q, i) => {
      const o = (q ?? {}) as Record<string, unknown>;
      const options = arr(o.options)
        .map((x) => str(x, 160))
        .filter((x): x is string => !!x)
        .slice(0, 4);
      const answer = Number(o.answer);
      const qq = str(o.q, 200);
      if (!qq || options.length < 2 || !(answer >= 0 && answer < options.length)) {
        add(`quiz[${i}]`, 'Pregunta inválida (se omitirá).');
        return null;
      }
      return { q: qq, options, answer, explain: str(o.explain, 300) ?? '' };
    })
    .filter((x): x is MissionSpec['quiz'][number] => !!x);

  const spec: MissionSpec = {
    title: title ?? 'Misión generada',
    skill: str(r.skill, 80) ?? title ?? '',
    domain: str(r.domain, 30) ?? 'general',
    scene: scene ?? '',
    summary: str(r.summary, 400) ?? '',
    objective: str(r.objective, 300) ?? str(r.summary, 300) ?? '',
    prerequisites: arr(r.prerequisites)
      .map((x) => str(x, 120))
      .filter((x): x is string => !!x)
      .slice(0, 6),
    difficulty,
    steps,
    quiz,
    commonErrors: arr(r.commonErrors)
      .map((e) => {
        const o = (e ?? {}) as Record<string, unknown>;
        const t = str(o.title, 80);
        return t ? { title: t, explain: str(o.explain, 300) ?? '' } : null;
      })
      .filter((x): x is { title: string; explain: string } => !!x)
      .slice(0, 6),
    missing: arr(r.missing)
      .map((x) => str(x, 80))
      .filter((x): x is string => !!x)
      .slice(0, 10),
  };
  // Las preguntas de quiz no bloquean; el resto sí.
  const blocking = issues.filter((i) => !i.path.startsWith('quiz'));
  return { ok: blocking.length === 0, issues, spec };
}
