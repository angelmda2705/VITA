import type { ActivityDef } from '../activities/types';
import type { MissionSpec } from './schema';

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/**
 * Convierte una misión validada en una actividad ejecutable. Reutiliza las guardias
 * de seguridad y los peligros de las actividades curadas del mismo escenario.
 */
export function specToActivity(spec: MissionSpec, curated: ActivityDef[], sceneIds: string[]): ActivityDef {
  const base = curated.filter((a) => a.scene === spec.scene);
  const used = new Set(spec.steps.map((s) => s.target));
  const domain = spec.domain && spec.domain !== 'general' ? spec.domain : base[0]?.domain ?? 'general';
  const skill = `${domain}.${base[0]?.skills[0]?.split('.')[1] ?? 'general'}`;
  return {
    id: 'gen_' + hash(spec.title + spec.scene + spec.steps.map((s) => s.target + s.action).join()),
    title: spec.title,
    domain,
    scene: spec.scene,
    summary: spec.summary,
    objective: spec.objective || spec.summary,
    disclaimer:
      'Misión generada automáticamente combinando componentes existentes de VITA y validada con las reglas de la simulación (incluido un ensayo en seco). Las explicaciones no tienen revisión humana: contrástalas con el Atlas del Saber.',
    difficulty: spec.difficulty,
    estMinutes: Math.max(3, Math.round(spec.steps.length * 0.8)),
    resetIds: [...new Set([...base.flatMap((a) => a.resetIds), ...sceneIds.filter((id) => used.has(id))])],
    playerSetup: base[0]?.playerSetup,
    skills: [...new Set(base.flatMap((a) => a.skills))].slice(0, 8),
    steps: spec.steps.map((s, idx) => {
      // Pasos repetidos sobre el mismo objeto y acción se cuentan de forma acumulada.
      const prior = spec.steps.slice(0, idx).filter((p) => p.target === s.target && p.action === s.action).reduce((a, p) => a + (p.count ?? 1), 0);
      // Asigna la habilidad según la acción usada en las actividades curadas, si existe.
      const sk = base.flatMap((a) => a.steps).find((st) => 'did' in st.done && (st.done.did.action === s.action || (Array.isArray(st.done.did.action) && st.done.did.action.includes(s.action))))?.skill;
      return {
        id: s.id,
        title: s.title,
        instruction: s.instruction,
        why: s.why,
        hints: s.hints,
        done: { did: { obj: s.target, action: s.action, times: prior + (s.count ?? 1) } },
        after: s.after,
        skill: sk ?? skill,
        focus: [s.target],
      };
    }),
    guards: base.flatMap((a) => a.guards),
    hazards: base.flatMap((a) => a.hazards ?? []),
    quiz: spec.quiz.map((q) => ({ ...q, skill })),
    commonErrors: spec.commonErrors,
    uses: [...used],
    generated: true,
  };
}
