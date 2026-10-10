/**
 * Escena interior: Cocina Escuela "La Jaiba" (ficticia, diseñada para el aprendizaje).
 * Coordenadas locales en metros; el origen está al centro del piso.
 */
import type { InstanceDef, Vec3 } from '../sim/types';

export const COCINA = {
  size: { w: 13, d: 9.5, h: 3.4 },
  spawn: { p: [0, 0, 3.4] as Vec3, yaw: Math.PI },
  counterY: 0.92,
  backZ: -4.75,
  stove: { x: 0.6, z: -4.15 },
  island: { x: 0, z: -0.7, w: 2.6, d: 1.05 },
};

const Y = COCINA.counterY;
const w = (p: Vec3, r = 0) => ({ t: 'world' as const, scene: 'cocina', p, r });
const S = COCINA.stove;

export function cocinaInstances(): InstanceDef[] {
  return [
    { id: 'sink_1', arch: 'sink', loc: w([-3.6, Y, -4.2]) },
    { id: 'spot_sink', arch: 'counter_spot', name: 'Junto al fregadero', loc: w([-2.75, Y, -4.25]) },
    { id: 'sponge_1', arch: 'utensil', name: 'Esponja', tags: ['sponge'], loc: { t: 'slot', slot: 'spot_sink' }, params: { home: 'spot_sink' } },
    { id: 'board_1', arch: 'cutting_board', loc: w([-1.8, Y, -4.15]) },
    { id: 'drawer_knives', arch: 'drawer', name: 'Cajón de cuchillos', loc: w([-1.8, 0.78, -4.12]) },
    { id: 'drawer_utensils', arch: 'drawer', name: 'Cajón de utensilios', loc: w([-0.75, 0.78, -4.12]) },
    { id: 'knife_1', arch: 'utensil', name: 'Cuchillo de chef', tags: ['knife', 'washable'], loc: { t: 'in', box: 'drawer_knives' } },
    { id: 'spatula_1', arch: 'utensil', name: 'Pala de madera', tags: ['spatula'], loc: { t: 'in', box: 'drawer_utensils' } },
    { id: 'whisk_1', arch: 'utensil', name: 'Batidor de globo', tags: ['whisk', 'washable'], loc: { t: 'in', box: 'drawer_utensils' } },
    { id: 'spoon_1', arch: 'utensil', name: 'Cuchara medidora (15 ml)', tags: ['measure_spoon', 'washable'], loc: { t: 'in', box: 'drawer_utensils' } },
    { id: 'pantry_1', arch: 'pantry', loc: w([-2.5, 1.75, -4.45]) },
    { id: 'oil_1', arch: 'oil_bottle', loc: { t: 'in', box: 'pantry_1' } },
    { id: 'salt_1', arch: 'salt_shaker', loc: { t: 'in', box: 'pantry_1' } },
    { id: 'burner_1', arch: 'burner', name: 'Hornilla delantera izquierda', loc: w([S.x - 0.2, Y + 0.05, S.z + 0.17]), params: { stove: 'stove' } },
    { id: 'burner_2', arch: 'burner', name: 'Hornilla delantera derecha', loc: w([S.x + 0.2, Y + 0.05, S.z + 0.17]), params: { stove: 'stove' } },
    { id: 'burner_3', arch: 'burner', name: 'Hornilla trasera izquierda', loc: w([S.x - 0.2, Y + 0.05, S.z - 0.17]), params: { stove: 'stove' } },
    { id: 'burner_4', arch: 'burner', name: 'Hornilla trasera derecha', loc: w([S.x + 0.2, Y + 0.05, S.z - 0.17]), params: { stove: 'stove' } },
    { id: 'oven_1', arch: 'oven', loc: w([S.x, 0.5, -4.05]) },
    { id: 'cabinet_1', arch: 'cabinet', name: 'Gabinete de sartenes', loc: w([2.05, 0.45, -4.12]) },
    { id: 'pan_1', arch: 'pan', loc: { t: 'in', box: 'cabinet_1' } },
    { id: 'pot_1', arch: 'pan', name: 'Olla', tags: ['pot'], loc: { t: 'in', box: 'cabinet_1' } },
    { id: 'spot_stove', arch: 'counter_spot', name: 'Encimera junto a la estufa', loc: w([1.65, Y, -4.2]) },
    { id: 'fridge_1', arch: 'fridge', loc: w([4.1, 0, -4.1]) },
    { id: 'egg_1', arch: 'egg', loc: { t: 'in', box: 'fridge_1' } },
    { id: 'egg_2', arch: 'egg', loc: { t: 'in', box: 'fridge_1' } },
    { id: 'egg_3', arch: 'egg', loc: { t: 'in', box: 'fridge_1' } },
    { id: 'tomato_1', arch: 'vegetable', name: 'Jitomate', loc: { t: 'in', box: 'fridge_1' }, params: { kind: 'tomato', mass: '110' } },
    { id: 'onion_1', arch: 'vegetable', name: 'Cuarto de cebolla', loc: { t: 'in', box: 'fridge_1' }, params: { kind: 'onion', mass: '60' } },
    { id: 'chile_1', arch: 'vegetable', name: 'Chile serrano', loc: { t: 'in', box: 'fridge_1' }, params: { kind: 'chile', mass: '12' } },
    { id: 'spot_island_a', arch: 'counter_spot', name: 'Isla (izquierda)', loc: w([-0.8, Y, -0.7]) },
    { id: 'spot_island_c', arch: 'counter_spot', name: 'Isla (derecha)', loc: w([0.85, Y, -0.7]) },
    { id: 'bowl_1', arch: 'bowl', loc: { t: 'slot', slot: 'spot_island_a' } },
    { id: 'scale_1', arch: 'scale', loc: w([0.0, Y, -0.85]) },
    { id: 'plate_1', arch: 'plate', loc: { t: 'slot', slot: 'spot_island_c' } },
    { id: 'timer_1', arch: 'kitchen_timer', loc: w([0.15, Y, -0.38]) },
    { id: 'trash_1', arch: 'trash_bin', loc: w([-5.2, 0, -4.0]) },
    { id: 'npc_chela', arch: 'npc', name: 'Doña Chela (chef instructora)', loc: w([3.0, 0, 0.9], -Math.PI / 2), params: { persona: 'chela' } },
    { id: 'poster_receta', arch: 'info_board', name: 'Cartel: higiene en la cocina', loc: w([-6.4, 1.7, -1], Math.PI / 2), params: { topic: 'higiene_cocina' } },
    { id: 'door_cocina_out', arch: 'door', name: 'Salida a la calle', state: { open: true }, loc: w([0, 0, 4.7]), params: { to: 'ciudad', spawn: 'cocina' } },
  ];
}

export const EGGS_MISSION_IDS = cocinaInstances()
  .filter((d) => !['npc_chela', 'poster_receta', 'door_cocina_out'].includes(d.id))
  .map((d) => d.id);
