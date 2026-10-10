/**
 * Instancias interactivas de la ciudad: puertas de los espacios de aprendizaje,
 * personajes con quienes hablar y carteles que explican qué es real y qué es aproximado.
 */
import type { InstanceDef } from '../sim/types';
import { LANDMARKS, doorOf } from '../world/cityLayout';

const w = (x: number, z: number, r = 0, y = 0) => ({ t: 'world' as const, scene: 'ciudad', p: [x, y, z] as [number, number, number], r });

export function ciudadInstances(): InstanceDef[] {
  const out: InstanceDef[] = [];
  for (const b of LANDMARKS) {
    if (!b.interior) continue;
    const d = doorOf(b);
    out.push({
      id: `door_${b.interior}`,
      arch: 'door',
      name: b.name!,
      state: { open: false },
      loc: w(d.x, d.z, d.yaw),
      params: { to: b.interior, spawn: 'door', ...(b.hours ? { opens: String(b.hours[0]), closes: String(b.hours[1]) } : {}) },
    });
  }
  out.push(
    { id: 'npc_guia', arch: 'npc', name: 'Don Chuy (guía de la ciudad)', loc: w(-84, 9, -Math.PI / 2), params: { persona: 'guia' } },
    { id: 'info_centro', arch: 'info_board', name: 'Cartel: el Centro', loc: w(-72, -9, -Math.PI / 2), params: { topic: 'zona:centro' } },
    { id: 'info_oficios', arch: 'info_board', name: 'Cartel: Barrio de Oficios', loc: w(-14, 7.5, 0), params: { topic: 'zona:oficios' } },
    { id: 'info_playa', arch: 'info_board', name: 'Cartel: la playa', loc: w(108, -8, Math.PI / 2), params: { topic: 'zona:playa' } },
    { id: 'info_puerto', arch: 'info_board', name: 'Cartel: el puerto', loc: w(60, 50, 0), params: { topic: 'zona:puerto' } },
    { id: 'info_laguna', arch: 'info_board', name: 'Cartel: la laguna', loc: w(-62, -70, -Math.PI / 2), params: { topic: 'zona:laguna' } },
    { id: 'info_industrial', arch: 'info_board', name: 'Cartel: zona industrial', loc: w(52, -8, 0), params: { topic: 'zona:industrial' } },
    { id: 'info_palmas', arch: 'info_board', name: 'Cartel: Colonia Las Palmas', loc: w(-58.5, -44, 0), params: { topic: 'zona:palmas' } },
  );
  return out;
}
