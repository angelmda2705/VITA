import { SCENE_NAMES } from '../instructor/context';
import type { World } from '../sim/World';

export interface CatalogObject {
  id: string;
  name: string;
  arch: string;
  tags: string[];
  actions: { id: string; label: string }[];
}

export interface Catalog {
  scenes: { id: string; name: string; objects: CatalogObject[] }[];
}

const SKIP = new Set(['npc', 'door', 'player', 'info_board']);

/**
 * Catálogo de capacidades: qué objetos existen en cada escenario y qué acciones admiten.
 * Es lo único que se le muestra a la IA para generar misiones.
 */
export function buildCatalog(w: World): Catalog {
  const scenes = new Map<string, CatalogObject[]>();
  for (const inst of w.instances.values()) {
    if (SKIP.has(inst.arch)) continue;
    const scene = w.sceneOf(inst);
    if (!scene || scene === 'ciudad') continue;
    const a = w.archOf(inst);
    const objs = scenes.get(scene) ?? [];
    objs.push({
      id: inst.id,
      name: inst.name,
      arch: inst.arch,
      tags: inst.tags,
      actions: a.actions.map((x) => ({ id: x.id, label: x.label.replace(/\{name\}/g, inst.name).replace(/\{held\}/g, '[objeto en mano]') })),
    });
    scenes.set(scene, objs);
  }
  return {
    scenes: [...scenes.entries()].map(([id, objects]) => ({ id, name: SCENE_NAMES[id] ?? id, objects })),
  };
}

/** Versión compacta para incluir en el prompt de la IA. */
export function catalogForPrompt(cat: Catalog): string {
  return cat.scenes
    .map(
      (s) =>
        `## Escenario "${s.id}" (${s.name})\n` +
        s.objects.map((o) => `- ${o.id} — ${o.name}: ${o.actions.map((a) => `${a.id} («${a.label}»)`).join(', ')}`).join('\n'),
    )
    .join('\n\n');
}
