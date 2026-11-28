/**
 * Escenas interiores adicionales (todas ficticias, diseñadas para el aprendizaje):
 * Casa Interactiva, Súper del Golfo, Fábrica VITA, Centro de Primeros Auxilios,
 * Taller de Electrónica y Centro de Negocios.
 * Coordenadas locales en metros; el origen está al centro del piso y la salida en +z.
 */
import type { InstanceDef, Vec3 } from '../sim/types';
import { ROUND1 } from '../library/factory';

export interface SceneSpec {
  size: { w: number; d: number; h: number };
  spawn: { p: Vec3; yaw: number };
}

const spec = (w: number, d: number, h: number): SceneSpec => ({ size: { w, d, h }, spawn: { p: [0, 0, d / 2 - 1.6], yaw: Math.PI } });

export const SCENES: Record<string, SceneSpec> = {
  casa: spec(12, 9, 3),
  super: spec(20, 14, 5),
  fabrica: spec(22, 14, 7),
  auxilios: spec(12, 10, 3.4),
  electronica: spec(12, 9, 3.2),
  negocios: spec(12, 10, 3.4),
};

const at = (scene: string) => (p: Vec3, r = 0) => ({ t: 'world' as const, scene, p, r });
const door = (scene: string): InstanceDef => ({
  id: `door_${scene}_out`,
  arch: 'door',
  name: 'Salida a la calle',
  state: { open: true },
  loc: at(scene)([0, 0, SCENES[scene].size.d / 2 - 0.3]),
  params: { to: 'ciudad', spawn: scene },
});

// ─────────────────────────────── CASA ───────────────────────────────
export const BENCH_Y = 0.92;

export function casaInstances(): InstanceDef[] {
  const w = at('casa');
  return [
    { id: 'valve_1', arch: 'angle_valve', loc: w([-3.0, 0.32, -3.95]) },
    { id: 'faucet_1', arch: 'faucet', loc: w([-3.0, 0.98, -4.1]), params: { valve: 'valve_1' } },
    { id: 'toolbox_1', arch: 'toolbox', loc: w([-0.6, 0, -3.9]) },
    { id: 'tool_screwdriver', arch: 'home_tool', name: 'Desarmador de cruz', tags: ['screwdriver'], loc: { t: 'in', box: 'toolbox_1' }, params: { home: 'toolbox_1' } },
    { id: 'tool_perica', arch: 'home_tool', name: 'Llave perica (ajustable)', tags: ['adjustable_wrench'], loc: { t: 'in', box: 'toolbox_1' }, params: { home: 'toolbox_1' } },
    { id: 'tool_pliers', arch: 'home_tool', name: 'Pinzas de electricista', tags: ['pliers'], loc: { t: 'in', box: 'toolbox_1' }, params: { home: 'toolbox_1' } },
    { id: 'washer_new', arch: 'home_tool', name: 'Empaque de hule nuevo (½")', tags: ['washer'], loc: { t: 'in', box: 'toolbox_1' } },
    { id: 'panel_1', arch: 'breaker_panel', loc: w([5.85, 1.5, -1.5], -Math.PI / 2) },
    { id: 'npc_tere', arch: 'npc', name: 'Doña Tere (maestra de mantenimiento)', loc: w([2.2, 0, 0.6], -Math.PI / 2), params: { persona: 'tere' } },
    { id: 'poster_casa', arch: 'info_board', name: 'Cartel: ¿lo reparo o llamo a un experto?', loc: w([-5.85, 1.6, 0], Math.PI / 2), params: { topic: 'herramientas_hogar' } },
    door('casa'),
  ];
}
export const CASA_MISSION_IDS = ['valve_1', 'faucet_1', 'toolbox_1', 'tool_screwdriver', 'tool_perica', 'tool_pliers', 'washer_new', 'panel_1'];

// ─────────────────────────────── SÚPER ───────────────────────────────
const PRODUCTS: [string, string, string, number, number, string, string, string?][] = [
  // id, shelf, nombre, precio, cantidad, unidad, categoría, calidad
  ['pr_egg6', 'shelf_eggs', 'Huevo blanco (6 piezas)', 33, 6, '$5.50 por pieza', 'egg'],
  ['pr_egg12', 'shelf_eggs', 'Huevo blanco (12 piezas)', 54, 12, '$4.50 por pieza', 'egg'],
  ['pr_egg30', 'shelf_eggs', 'Huevo blanco (30 piezas)', 129, 30, '$4.30 por pieza', 'egg'],
  ['pr_tomato', 'shelf_veg', 'Jitomate saladet (1 kg)', 28, 1, '$28 por kg', 'tomato'],
  ['pr_tomato_bad', 'shelf_veg', 'Jitomate magullado (1 kg, oferta)', 15, 1, '$15 por kg', 'tomato', 'bad'],
  ['pr_onion', 'shelf_veg', 'Cebolla blanca (pieza)', 9, 1, '$9 por pieza', 'onion'],
  ['pr_chile', 'shelf_veg', 'Chile serrano (100 g)', 8, 1, '$80 por kg', 'chile'],
  ['pr_oil1l', 'shelf_dry', 'Aceite vegetal (1 L)', 42, 1, '$42 por litro', 'oil'],
  ['pr_oil500', 'shelf_dry', 'Aceite vegetal (500 ml)', 27, 1, '$54 por litro', 'oil'],
  ['pr_soda', 'shelf_dry', 'Refresco de cola (2 L)', 35, 1, '$17.50 por litro', 'extra'],
  ['pr_cookies', 'shelf_dry', 'Galletas de chocolate', 22, 1, '$22 por paquete', 'extra'],
];

export function superInstances(): InstanceDef[] {
  const w = at('super');
  const out: InstanceDef[] = [
    { id: 'shelf_eggs', arch: 'shelf', name: 'Refrigerador de huevo y lácteos', loc: w([-6.5, 0, -2.5], Math.PI / 2) },
    { id: 'shelf_veg', arch: 'shelf', name: 'Frutas y verduras', loc: w([-1.5, 0, -2.5]) },
    { id: 'shelf_dry', arch: 'shelf', name: 'Abarrotes', loc: w([3.5, 0, -2.5]) },
    { id: 'cart_1', arch: 'cart', loc: w([-1.8, 0, 3.6]) },
    { id: 'list_1', arch: 'shopping_list', loc: w([-3.2, 1.05, 4.6]) },
    { id: 'register_1', arch: 'register', loc: w([5.5, 0, 3.4], -Math.PI / 2), params: { cart: 'cart_1' } },
    { id: 'npc_lalo', arch: 'npc', name: 'Lalo (encargado del súper)', loc: w([6.6, 0, 3.4], -Math.PI / 2), params: { persona: 'lalo' } },
    door('super'),
  ];
  for (const [id, shelf, name, price, qty, unit, cat, quality] of PRODUCTS) {
    out.push({
      id,
      arch: 'product',
      name,
      state: { price, qty, unit, cat, quality: quality ?? 'ok' },
      loc: { t: 'in', box: shelf },
      params: { cart: 'cart_1', home: shelf, register: 'register_1' },
    });
  }
  return out;
}
export const SUPER_MISSION_IDS = superInstances()
  .filter((d) => d.arch !== 'npc' && d.arch !== 'door')
  .map((d) => d.id);

// ─────────────────────────────── FÁBRICA ───────────────────────────────
export function fabricaInstances(): InstanceDef[] {
  const w = at('fabrica');
  const out: InstanceDef[] = [
    { id: 'line_1', arch: 'bottling_line', loc: w([0, 0, -2.2]) },
    { id: 'ppe_1', arch: 'ppe_station', loc: w([-8.5, 0, 4.5], Math.PI / 2) },
    { id: 'flow_1', arch: 'flow_board', loc: w([-4.5, 1.6, 6.7], Math.PI) },
    { id: 'npc_ruben', arch: 'npc', name: 'Ing. Rubén (calidad)', loc: w([3.2, 0, 1.6], -Math.PI / 2), params: { persona: 'ruben' } },
    door('fabrica'),
  ];
  for (let i = 0; i < ROUND1.length; i++) {
    out.push({ id: `bottle_${i}`, arch: 'bottle', name: `Botella ${i + 1}`, loc: { t: 'in', box: 'line_1' }, params: { line: 'line_1', idx: String(i) } });
  }
  return out;
}
export const FABRICA_MISSION_IDS = ['line_1', ...ROUND1.map((_, i) => `bottle_${i}`)];

// ─────────────────────────────── PRIMEROS AUXILIOS ───────────────────────────────
export function auxiliosInstances(): InstanceDef[] {
  const w = at('auxilios');
  return [
    { id: 'manikin_1', arch: 'cpr_manikin', loc: w([0, 0, -1.2]), params: { cord: 'cord_1' } },
    { id: 'cord_1', arch: 'extension_cord', loc: w([1.25, 0, -1.9]) },
    { id: 'aed_cab_1', arch: 'aed_cabinet', loc: w([-5.85, 1.25, -2.2], Math.PI / 2) },
    { id: 'aed_1', arch: 'aed', loc: { t: 'in', box: 'aed_cab_1' } },
    { id: 'npc_ana', arch: 'npc', name: 'Ana (paramédica instructora)', loc: w([3.2, 0, 1.4], -Math.PI / 2), params: { persona: 'ana' } },
    { id: 'poster_rcp', arch: 'info_board', name: 'Cartel: cadena de supervivencia', loc: w([0, 1.6, -4.85]), params: { topic: 'rcp' } },
    door('auxilios'),
  ];
}
export const AUXILIOS_MISSION_IDS = ['manikin_1', 'cord_1', 'aed_cab_1', 'aed_1'];

// ─────────────────────────────── ELECTRÓNICA ───────────────────────────────
export function electronicaInstances(): InstanceDef[] {
  const w = at('electronica');
  const Y = BENCH_Y;
  const z = -3.45;
  const sock = (id: string, name: string, x: number, accept: string): InstanceDef => ({
    id,
    arch: 'bb_socket',
    name,
    loc: w([x, Y + 0.04, z]),
    params: { switch: 'sw_1', accept },
  });
  const res = (id: string, ohms: number, bands: string): InstanceDef => ({
    id,
    arch: 'resistor',
    name: `Resistencia de ${ohms >= 1000 ? ohms / 1000 + ' k' : ohms + ' '}Ω`,
    state: { bands, reading: ohms >= 1000 ? `${(ohms * 0.995) / 1000} kΩ` : `${Math.round(ohms * 0.99 * 10) / 10} Ω` },
    loc: { t: 'in', box: 'tray_1' },
    params: { ohms: String(ohms), home: 'tray_1' },
  });
  return [
    { id: 'circuit_1', arch: 'circuit_board', loc: w([0, Y, z - 0.12]), params: { bat: 'bb_bat', res: 'bb_res', led: 'bb_led', switch: 'sw_1' } },
    sock('bb_bat', 'Broche de la batería', -0.42, 'battery'),
    { id: 'sw_1', arch: 'bb_switch', loc: w([-0.18, Y + 0.04, z]), params: { circuit: 'circuit_1' } },
    sock('bb_res', 'Hilera de la resistencia', 0.08, 'resistor'),
    sock('bb_led', 'Hilera del LED', 0.34, 'led'),
    { id: 'tray_1', arch: 'parts_tray', loc: w([1.25, Y, z]) },
    res('res_10', 10, 'café-negro-negro'),
    res('res_330', 330, 'naranja-naranja-café'),
    res('res_470', 470, 'amarillo-violeta-café'),
    res('res_1k', 1000, 'café-negro-rojo'),
    { id: 'led_1', arch: 'led_part', loc: { t: 'in', box: 'tray_1' }, params: { home: 'tray_1' } },
    { id: 'led_2', arch: 'led_part', name: 'LED rojo de 5 mm (repuesto)', loc: { t: 'in', box: 'tray_1' }, params: { home: 'tray_1' } },
    { id: 'bat_1', arch: 'battery_9v', loc: { t: 'in', box: 'tray_1' }, params: { home: 'tray_1' } },
    { id: 'meter_1', arch: 'multimeter', loc: w([-1.3, Y, z]) },
    { id: 'npc_neto', arch: 'npc', name: 'Neto (técnico en electrónica)', loc: w([2.6, 0, 0.4], -Math.PI / 2), params: { persona: 'neto' } },
    { id: 'poster_ohm', arch: 'info_board', name: 'Cartel: ley de Ohm', loc: w([-5.85, 1.6, -1], Math.PI / 2), params: { topic: 'ley_ohm' } },
    door('electronica'),
  ];
}
export const ELECTRONICA_MISSION_IDS = electronicaInstances()
  .filter((d) => !['npc', 'door', 'info_board'].includes(d.arch))
  .map((d) => d.id);

// ─────────────────────────────── NEGOCIOS ───────────────────────────────
export function negociosInstances(): InstanceDef[] {
  const w = at('negocios');
  return [
    { id: 'desk_1', arch: 'biz_desk', loc: w([0, 0, -2.6]), params: { client: 'client_1' } },
    { id: 'report_1', arch: 'biz_doc', name: 'Reporte del mecánico', loc: w([-0.55, 0.78, -2.5]), params: { client: 'client_1' } },
    { id: 'client_1', arch: 'biz_client', name: 'Sra. Gloria (clienta)', loc: w([1.9, 0, -0.6], -Math.PI * 0.75), params: { persona: 'gloria' } },
    { id: 'board_biz', arch: 'biz_board', loc: w([0, 1.6, -4.85]) },
    { id: 'npc_marisol', arch: 'npc', name: 'Marisol (asesora de negocios)', loc: w([-3.0, 0, 1.0], Math.PI / 2), params: { persona: 'marisol' } },
    door('negocios'),
  ];
}
export const NEGOCIOS_MISSION_IDS = ['desk_1', 'report_1', 'client_1'];

export function extraInstances(): InstanceDef[] {
  return [...casaInstances(), ...superInstances(), ...fabricaInstances(), ...auxiliosInstances(), ...electronicaInstances(), ...negociosInstances()];
}
