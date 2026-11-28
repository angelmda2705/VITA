import type { ActivityRuntime } from '../activities/ActivityRuntime';
import { MODE_LABEL } from '../activities/types';
import type { World } from '../sim/World';

export type Verbosity = 'básico' | 'intermedio' | 'avanzado';

export interface ObjSummary {
  id: string;
  name: string;
  status?: string;
  actions: { id: string; label: string; enabled: boolean; why?: string }[];
}

/** Instantánea del contexto del usuario: lo único que el instructor (local o IA) puede afirmar. */
export interface InstructorContext {
  scene: string;
  sceneName: string;
  hour: number;
  target: ObjSummary | null;
  nearby: ObjSummary[];
  held: string | null;
  inventory: string[];
  activity: null | {
    id: string;
    title: string;
    mode: string;
    status: string;
    halted: string | null;
    objective: string;
    current: { id: string; title: string; why: string; instruction?: string } | null;
    done: string[];
    pending: string[];
    progress: string;
    hintsUsed: number;
  };
  recentActions: { n: number; obj: string; action: string; ok: boolean; msg: string }[];
  recentMistakes: { obj: string; action: string; type: string; msg: string }[];
  level: Verbosity;
  skills: Record<string, string>;
}

export function summarize(w: World, id: string): ObjSummary | null {
  const inst = w.get(id);
  if (!inst) return null;
  const a = w.archOf(inst);
  return {
    id,
    name: inst.name,
    status: a.status?.(inst.state),
    actions: w.actionsFor(id).map((x) => ({ id: x.def.id, label: x.def.label, enabled: x.enabled, why: x.enabled ? undefined : x.why })),
  };
}

export const SCENE_NAMES: Record<string, string> = {
  ciudad: 'Ciudad (Tampico–Madero, versión estilizada)',
  taller: 'Taller Mecánico VITA',
  cocina: 'Cocina Escuela La Jaiba',
  casa: 'Casa Interactiva',
  super: 'Súper del Golfo',
  fabrica: 'Fábrica VITA',
  auxilios: 'Centro de Primeros Auxilios',
  electronica: 'Taller de Electrónica',
  negocios: 'Centro de Negocios',
};

export function buildContext(opts: {
  world: World;
  runtime: ActivityRuntime | null;
  targetId: string | null;
  nearbyIds: string[];
  level: Verbosity;
  skills?: Record<string, string>;
}): InstructorContext {
  const { world: w, runtime: rt } = opts;
  const player = w.get('player');
  const scene = String(player?.state.scene ?? 'ciudad');
  const log = w.log.slice(-14);
  let activity: InstructorContext['activity'] = null;
  if (rt && (rt.status === 'active' || rt.status === 'halted' || rt.status === 'complete')) {
    const cur = rt.current();
    const p = rt.progress();
    activity = {
      id: rt.def.id,
      title: rt.def.title,
      mode: MODE_LABEL[rt.mode],
      status: rt.status,
      halted: rt.hazard?.message ?? null,
      objective: rt.def.objective,
      current: cur
        ? { id: cur.id, title: cur.title, why: cur.why, instruction: rt.mode === 'challenge' ? undefined : cur.instruction }
        : null,
      done: rt.def.steps.filter((s) => rt.steps[s.id].done).map((s) => s.title),
      pending: rt.def.steps.filter((s) => !rt.steps[s.id].done && !s.optional).map((s) => s.title),
      progress: `${p.done}/${p.total}`,
      hintsUsed: rt.hints,
    };
  }
  const name = (id: string) => w.get(id)?.name ?? id;
  return {
    scene,
    sceneName: SCENE_NAMES[scene] ?? scene,
    hour: Number(player?.state.hour ?? 12),
    target: opts.targetId ? summarize(w, opts.targetId) : null,
    nearby: opts.nearbyIds.map((id) => summarize(w, id)).filter((x): x is ObjSummary => !!x).slice(0, 12),
    held: w.held()?.name ?? null,
    inventory: w.inventory.map(name),
    activity,
    recentActions: log.map((e) => ({ n: e.n, obj: name(e.obj), action: e.action, ok: e.ok, msg: e.msg })),
    recentMistakes: (rt ? rt.recentMistakes(5) : w.log.filter((e) => e.mistake).slice(-5)).map((e) => ({
      obj: name(e.obj),
      action: e.action,
      type: e.mistake!.type,
      msg: e.mistake!.message,
    })),
    level: opts.level,
    skills: opts.skills ?? {},
  };
}
