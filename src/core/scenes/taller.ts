/**
 * Escena interior: Taller Mecánico VITA (ficticio, diseñado para el aprendizaje).
 * Coordenadas locales en metros; el origen está al centro del piso.
 */
import type { InstanceDef, Vec3 } from '../sim/types';

export const TALLER = {
  size: { w: 18, d: 13, h: 5.2 },
  spawn: { p: [0, 0, 5] as Vec3, yaw: Math.PI },
  /** El auto apunta hacia -z (frente al muro del fondo). */
  car: { p: [-3.2, 0, 0] as Vec3, wheelbase: 2.5, track: 1.52, wheelR: 0.31 },
};

const C = TALLER.car;
/** Posición en el mundo de un punto expresado en el marco del auto (x = derecha, z = atrás). */
export function carPoint(x: number, y: number, z: number): Vec3 {
  return [C.p[0] + x, C.p[1] + y, C.p[2] + z];
}
const hx = C.track / 2;
const hz = C.wheelbase / 2;
export const WHEELS = {
  fl: carPoint(-hx, C.wheelR, -hz),
  fr: carPoint(hx, C.wheelR, -hz),
  rl: carPoint(-hx, C.wheelR, hz),
  rr: carPoint(hx, C.wheelR, hz),
};

const w = (p: Vec3, r = 0) => ({ t: 'world' as const, scene: 'taller', p, r });

export function tallerInstances(): InstanceDef[] {
  const defs: InstanceDef[] = [
    { id: 'car_1', arch: 'training_car', loc: w(C.p), params: { hub: 'hub_fl' } },
    { id: 'trunk_1', arch: 'car_trunk', loc: w(carPoint(0, 0.85, 2.05)), params: { car: 'car_1' } },
    { id: 'bay_1', arch: 'work_bay', loc: w([-6.2, 0, 2.6]) },
    { id: 'hub_fl', arch: 'hub', name: 'Cubo delantero izquierdo', loc: w([WHEELS.fl[0] - 0.12, WHEELS.fl[1], WHEELS.fl[2]]), params: { car: 'car_1' } },
    {
      id: 'wheel_fl',
      arch: 'wheel',
      name: 'Rueda delantera izquierda',
      tags: ['kit_tire'],
      state: { flat: true, pressure: 3 },
      loc: { t: 'slot', slot: 'hub_fl' },
      params: { car: 'car_1', home: 'trunk_1' },
    },
    {
      id: 'wheel_spare',
      arch: 'wheel',
      name: 'Rueda de repuesto',
      state: { flat: false, pressure: 32 },
      loc: { t: 'in', box: 'trunk_1' },
      params: { car: 'car_1' },
    },
    { id: 'tire_fr', arch: 'static_tire', name: 'Rueda delantera derecha', loc: w([WHEELS.fr[0] + 0.12, WHEELS.fr[1], WHEELS.fr[2]]) },
    { id: 'tire_rl', arch: 'static_tire', name: 'Rueda trasera izquierda', loc: w([WHEELS.rl[0] - 0.12, WHEELS.rl[1], WHEELS.rl[2]]) },
    { id: 'tire_rr', arch: 'static_tire', name: 'Rueda trasera derecha', loc: w([WHEELS.rr[0] + 0.12, WHEELS.rr[1], WHEELS.rr[2]]) },
    {
      id: 'lp_ok',
      arch: 'lift_point',
      name: 'Muesca reforzada del estribo (tras la rueda delantera)',
      tags: ['liftpoint_ok'],
      loc: w(carPoint(-hx - 0.05, 0.12, -hz + 0.5)),
      params: { car: 'car_1' },
    },
    {
      id: 'lp_floor',
      arch: 'lift_point',
      name: 'Lámina del piso del habitáculo',
      loc: w(carPoint(-0.35, 0.12, 0.1)),
      params: {
        car: 'car_1',
        badWhy: 'La lámina del piso es delgada: el gato la hundiría y el auto podría caer. Usa la muesca reforzada del estribo, marcada en el manual.',
      },
    },
    {
      id: 'lp_bumper',
      arch: 'lift_point',
      name: 'Defensa delantera',
      loc: w(carPoint(-0.45, 0.3, -2.05)),
      params: {
        car: 'car_1',
        badWhy: 'La defensa es de plástico y no soporta el peso del auto: se rompería y el auto caería. Usa la muesca reforzada del estribo.',
      },
    },
    { id: 'chock_rr', arch: 'chock_spot', name: 'Detrás de la rueda trasera derecha (diagonal opuesta)', tags: ['chock_ok'], loc: w(carPoint(hx, 0.08, hz + 0.45)) },
    { id: 'chock_rl', arch: 'chock_spot', name: 'Detrás de la rueda trasera izquierda (mismo lado)', loc: w(carPoint(-hx, 0.08, hz + 0.45)) },
    { id: 'jack_1', arch: 'scissor_jack', loc: { t: 'in', box: 'trunk_1' }, params: { home: 'trunk_1' } },
    { id: 'wrench_1', arch: 'lug_wrench', loc: { t: 'in', box: 'trunk_1' }, params: { home: 'trunk_1' } },
    { id: 'rack_1', arch: 'tool_rack', loc: w([-8.6, 1.4, -2.2], Math.PI / 2) },
    { id: 'chock_1', arch: 'wheel_chock', loc: { t: 'in', box: 'rack_1' }, params: { home: 'rack_1' } },
    { id: 'gauge_1', arch: 'tire_gauge', loc: { t: 'in', box: 'rack_1' }, params: { home: 'rack_1' } },
    { id: 'gloves_1', arch: 'work_gloves', loc: { t: 'in', box: 'rack_1' } },
    { id: 'npc_beto', arch: 'npc', name: 'Don Beto (instructor de mecánica)', loc: w([0.6, 0, 1.2], -Math.PI / 2), params: { persona: 'beto' } },
    {
      id: 'poster_llanta',
      arch: 'info_board',
      name: 'Cartel: secuencia en estrella',
      loc: w([-3.2, 2.2, -6.35]),
      params: { topic: 'secuencia_estrella' },
    },
    {
      id: 'door_taller_out',
      arch: 'door',
      name: 'Salida a la calle',
      state: { open: true },
      loc: w([0, 0, 6.4]),
      params: { to: 'ciudad', spawn: 'taller' },
    },
  ];
  for (let i = 0; i < 5; i++) {
    defs.push({
      id: `lug_fl_${i}`,
      arch: 'lug_nut',
      name: `Birlo ${i + 1}`,
      tags: ['lug:fl'],
      loc: w([WHEELS.fl[0] - 0.16, WHEELS.fl[1] + 0.06 * Math.sin((i * 2 * Math.PI) / 5), WHEELS.fl[2] + 0.06 * Math.cos((i * 2 * Math.PI) / 5)]),
      params: { hub: 'hub_fl', car: 'car_1', pos: String(i), count: '5' },
    });
  }
  return defs;
}

/** Instancias que una misión de cambio de llanta debe restaurar para poder repetirse. */
export const TIRE_MISSION_IDS = [
  'car_1',
  'trunk_1',
  'bay_1',
  'hub_fl',
  'wheel_fl',
  'wheel_spare',
  'tire_fr',
  'tire_rl',
  'tire_rr',
  'lp_ok',
  'lp_floor',
  'lp_bumper',
  'chock_rr',
  'chock_rl',
  'jack_1',
  'wrench_1',
  'chock_1',
  'gauge_1',
  'gloves_1',
  'lug_fl_0',
  'lug_fl_1',
  'lug_fl_2',
  'lug_fl_3',
  'lug_fl_4',
];

/** Bahía 2 del taller: banco de motor didáctico y estación de bicicletas. */
export function tallerBay2Instances(): InstanceDef[] {
  const parts: [string, string, number][] = [
    ['crankshaft', 'p_crank', 1],
    ['piston', 'p_piston', 4],
    ['cylinder_head', 'p_head', 1],
    ['head_gasket', 'p_gasket', 1],
    ['camshaft', 'p_cam', 1],
    ['timing_belt', 'p_belt', 1],
    ['oil_pan', 'p_pan', 1],
    ['spark_plugs', 'p_plugs', 1],
  ];
  const defs: InstanceDef[] = [
    { id: 'engine_1', arch: 'engine_stand', loc: w([4.2, 0, -4.3]) },
    { id: 'shelf_parts', arch: 'parts_shelf', loc: w([1.4, 0, -5.95]) },
    { id: 'tool_torque', arch: 'shop_tool', name: 'Torquímetro', tags: ['torque_wrench'], loc: { t: 'in', box: 'shelf_parts' } },
    { id: 'tool_ring', arch: 'shop_tool', name: 'Compresor de anillos', tags: ['ring_compressor'], loc: { t: 'in', box: 'shelf_parts' } },
    { id: 'tool_oilcan', arch: 'shop_tool', name: 'Aceitera de ensamble', tags: ['oil_can'], loc: { t: 'in', box: 'shelf_parts' } },
    { id: 'bike_1', arch: 'bicycle', loc: w([2.6, 0, 4.2], Math.PI / 2) },
    { id: 'bike_wheel_r', arch: 'bike_wheel', loc: { t: 'slot', slot: 'bike_1' }, params: { bike: 'bike_1', tube: 'bike_tube_1' } },
    { id: 'bike_tube_1', arch: 'bike_tube', loc: { t: 'in', box: 'bike_wheel_r' } },
    { id: 'tub_1', arch: 'water_tub', loc: w([1.5, 0, 3.0]) },
    { id: 'bike_crate', arch: 'parts_shelf', name: 'Caja de herramientas de bici', loc: w([4.1, 0, 5.3], Math.PI) },
    { id: 'tool_pump', arch: 'shop_tool', name: 'Bomba de piso con manómetro', tags: ['pump'], loc: { t: 'in', box: 'bike_crate' } },
    { id: 'tool_levers', arch: 'shop_tool', name: 'Desmontadores de llanta', tags: ['tire_lever'], loc: { t: 'in', box: 'bike_crate' } },
    { id: 'tool_patch', arch: 'shop_tool', name: 'Kit de parches (lija, pegamento y parches)', tags: ['patch_kit'], loc: { t: 'in', box: 'bike_crate' } },
  ];
  for (const [tag, id, n] of parts) {
    for (let i = 0; i < n; i++) defs.push({ id: n > 1 ? `${id}_${i + 1}` : id, arch: 'part_' + tag, loc: { t: 'in', box: 'shelf_parts' } });
  }
  return defs;
}

export const ENGINE_MISSION_IDS = ['engine_1', 'shelf_parts', 'tool_torque', 'tool_ring', 'tool_oilcan', 'p_crank', 'p_piston_1', 'p_piston_2', 'p_piston_3', 'p_piston_4', 'p_head', 'p_gasket', 'p_cam', 'p_belt', 'p_pan', 'p_plugs'];
export const BIKE_MISSION_IDS = ['bike_1', 'bike_wheel_r', 'bike_tube_1', 'tub_1', 'bike_crate', 'tool_pump', 'tool_levers', 'tool_patch'];
