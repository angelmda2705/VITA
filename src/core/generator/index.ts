import type { ActivityDef } from '../activities/types';
import type { World } from '../sim/World';
import { buildCatalog, catalogForPrompt, type Catalog } from './catalog';
import { dryRun } from './dryRun';
import { generateLocal, detectSkill } from './local';
import { validateMission, type MissionSpec, type ValidationIssue } from './schema';
import { specToActivity } from './toActivity';

export { buildCatalog, catalogForPrompt, generateLocal, detectSkill, validateMission };
export type { Catalog, MissionSpec };

export interface PreparedMission {
  ok: boolean;
  activity?: ActivityDef;
  spec?: MissionSpec;
  issues: ValidationIssue[];
}

/**
 * Pipeline completo de habilitación de una misión generada:
 * datos no confiables → validación de esquema → conversión → ensayo en seco con reglas y guardias.
 */
export function prepareMission(raw: unknown, makeWorld: () => World, curated: ActivityDef[]): PreparedMission {
  const w = makeWorld();
  const cat = buildCatalog(w);
  const v = validateMission(raw, cat);
  if (!v.ok || !v.spec) return { ok: false, spec: v.spec, issues: v.issues };
  const sceneIds = cat.scenes.find((s) => s.id === v.spec!.scene)?.objects.map((o) => o.id) ?? [];
  const activity = specToActivity(v.spec, curated, sceneIds);
  const dr = dryRun(v.spec, makeWorld, activity);
  if (!dr.ok) return { ok: false, spec: v.spec, issues: [...v.issues, ...dr.issues.map((i) => ({ path: `steps.${i.step}`, message: i.message }))] };
  return { ok: true, activity, spec: v.spec, issues: v.issues };
}
