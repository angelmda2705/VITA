import { ActivityRuntime } from '../activities/ActivityRuntime';
import type { ActivityDef } from '../activities/types';
import type { Instance } from '../sim/types';
import type { World } from '../sim/World';
import type { MissionSpec } from './schema';

export interface DryRunResult {
  ok: boolean;
  issues: { step: string; message: string }[];
  performed: number;
}

/**
 * Ensayo en seco: ejecuta la misión en un mundo nuevo con un "jugador automático"
 * que solo puede usar las acciones permitidas. Si algún paso es imposible con las
 * reglas de la simulación, la misión no se habilita.
 */
export function dryRun(spec: MissionSpec, makeWorld: () => World, activity?: ActivityDef): DryRunResult {
  const w = makeWorld();
  if (w.get('player')) w.setState('player', 'scene', spec.scene);
  // Con la actividad convertida, el ensayo respeta también sus guardias de seguridad.
  const rt = activity ? new ActivityRuntime(activity, w, 'challenge') : null;
  rt?.start();
  const issues: DryRunResult['issues'] = [];
  let performed = 0;

  const tryEquip = (pred: () => boolean): boolean => {
    if (pred()) return true;
    const prev = w.equipped;
    for (const id of [...w.inventory]) {
      if (!w.equip(id)) continue;
      if (pred()) return true;
    }
    w.equip(prev);
    return pred();
  };

  const attempt = (inst: Instance, actionId: string): { ok: boolean; message: string } => {
    const def = w.archOf(inst).actions.find((a) => a.id === actionId);
    if (!def) return { ok: false, message: `La acción ${actionId} no existe.` };
    const ready = () => w.isVisible(inst, def) && w.checkRequires(inst, def).ok;
    // El jugador automático puede esperar (calentar, enfriar) hasta 2 minutos simulados.
    for (let tries = 0; tries < 9 && !tryEquip(ready); tries++) w.tick(15);
    const choice = def.choice?.options.find((o) => o.correct)?.id;
    const r = w.perform(inst.id, actionId, choice ? { choice } : {});
    return { ok: r.ok, message: r.message };
  };

  for (const s of spec.steps) {
    const inst = w.get(s.target);
    if (!inst) {
      issues.push({ step: s.id, message: `No existe ${s.target}.` });
      break;
    }
    const n = s.count ?? 1;
    let failed = false;
    for (let i = 0; i < n; i++) {
      const r = attempt(inst, s.action);
      if (!r.ok) {
        issues.push({ step: s.id, message: `«${s.title}» no se puede ejecutar en ese orden: ${r.message}` });
        failed = true;
        break;
      }
      performed++;
      w.tick(0.5);
    }
    if (failed) break;
  }
  if (rt && issues.length === 0) {
    rt.update();
    if (rt.status !== 'complete') issues.push({ step: '$', message: 'Tras ejecutar todos los pasos la misión no queda completa.' });
  }
  rt?.dispose();
  return { ok: issues.length === 0, issues, performed };
}
