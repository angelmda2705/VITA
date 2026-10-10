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
