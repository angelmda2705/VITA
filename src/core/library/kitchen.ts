/**
 * Arquetipos y sistemas de la Cocina VITA.
 *
 * Modelo térmico simplificado y determinista (tiempo acelerado ≈ ×4):
 *  - La sartén se acerca exponencialmente a la temperatura objetivo de la flama.
 *  - Huevo y verdura se cocinan en función de la temperatura y el tiempo.
 *  - Sin mover la comida, o con la sartén demasiado caliente, se quema.
 *  - Al retirar la sartén del fuego, el calor residual sigue cocinando.
 * Son reglas didácticas, no un modelo científico exacto.
 */
import type { Archetype, Cond, StateMap } from '../sim/types';
import type { Registry, World } from '../sim/World';
import { examine, openable, pickable, socketPlace, storable } from './components';

export const HEAT_TARGET = [22, 150, 205, 285];
export const HEAT_LABEL = ['apagada', 'baja', 'media', 'alta'];
export const OVERHEAT_C = 245;
const CUT_LABEL = ['entero', 'en mitades', 'en rodajas', 'picado en cubitos'];

function eggLevel(d: number): string {
  if (d < 0.6) return 'crudo';
  if (d < 0.85) return 'tierno';
  if (d <= 1.3) return 'en su punto';
  if (d <= 1.8) return 'seco';
  return 'muy seco';
}

export interface DishRating {
  quality: number;
  label: string;
  notes: string[];
  safe: boolean;
}

/** Califica unos huevos a la mexicana a partir del estado registrado del plato. */
export function rateScrambledEggs(s: StateMap): DishRating {
  const notes: string[] = [];
  let q = 100;
  let safe = true;
  const eggs = Number(s.eggs ?? 0);
  const egg = Number(s.eggDone ?? 0);
  const veg = Number(s.veg ?? 0);
  const vegDone = Number(s.vegDone ?? 0);
  const burnt = Number(s.burnt ?? 0);
  const salt = Number(s.salt ?? 0);
  const oil = Number(s.oil ?? 0);
  const beaten = Number(s.beaten ?? 0);

  if (eggs === 0) {
    q -= 70;
    notes.push('No hay huevo en el plato.');
  } else {
    const lvl = eggLevel(egg);
    if (lvl === 'crudo') {
      q -= 60;
      safe = false;
      notes.push('El huevo quedó crudo: no es seguro comerlo (riesgo de Salmonella). Cocina hasta que no quede líquido.');
    } else if (lvl === 'tierno') {
      q -= 12;
      notes.push('El huevo quedó un poco tierno; unos segundos más lo habrían dejado en su punto.');
    } else if (lvl === 'en su punto') notes.push('Huevo en su punto: cuajado, suave y jugoso.');
    else if (lvl === 'seco') {
      q -= 20;
      notes.push('El huevo quedó seco: retíralo del fuego un poco antes, el calor residual lo sigue cocinando.');
    } else {
      q -= 35;
      notes.push('El huevo quedó muy seco y correoso: se cocinó demasiado tiempo.');
    }
    if (eggs < 2) {
      q -= 10;
      notes.push('La receta pide 2 huevos.');
    }
    if (beaten < 2) {
      q -= 10;
      notes.push('Faltó batir: quedaron trozos de clara sin integrar.');
    }
  }
  if (burnt > 0.35) {
    q -= 40;
    notes.push('Se quemó: la sartén estaba demasiado caliente o no moviste la comida.');
  } else if (burnt > 0.12) {
    q -= 12;
    notes.push('Partes demasiado doradas: mueve la mezcla con más frecuencia.');
  }
  if (veg < 3) {
    q -= 8 * (3 - veg);
    notes.push(`Faltan verduras: lleva jitomate, cebolla y chile (pusiste ${veg} de 3).`);
  } else if (vegDone < 0.6) {
    q -= 12;
    notes.push('La verdura quedó cruda: sofríela antes de agregar el huevo.');
  } else if (vegDone > 3) {
    q -= 12;
    notes.push('La verdura se pasó de cocción.');
  } else notes.push('Verdura bien sofrita.');
  if (salt === 0) {
    q -= 10;
    notes.push('Le faltó sal.');
  } else if (salt > 2.5) {
    q -= 25;
    notes.push('Quedó muy salado.');
  } else if (salt > 1.5) {
    q -= 10;
    notes.push('Quedó algo salado.');
  }
  if (oil === 0) {
    q -= 15;
    notes.push('Sin aceite la comida se pega y se quema.');
  } else if (oil > 45) {
    q -= 20;
    notes.push('Demasiado aceite: quedó grasoso. Medir con cuchara evita este error.');
  } else if (oil > 25) {
    q -= 12;
    notes.push('Algo grasoso: la receta pide una cucharada (15 ml).');
  }
  q = Math.max(0, Math.min(100, Math.round(q)));
  const label = !safe ? 'Platillo no seguro' : q >= 85 ? 'Excelente' : q >= 70 ? 'Bueno' : q >= 50 ? 'Aceptable' : 'Necesita práctica';
  return { quality: q, label, notes, safe };
}

const panFood: Cond = { any: [{ st: 'held', key: 'eggs', gt: 0 }, { st: 'held', key: 'veg', gt: 0 }] };

export const kitchenArchetypes: Archetype[] = [
  {
    id: 'sink',
    name: 'Fregadero',
    description: 'Tarja con llave mezcladora, jabón y escurridor.',
    tags: ['sink'],
    model: 'sink',
    knowledge: 'fregadero',
    initial: {},
    actions: [
      {
        id: 'wash_hands',
        label: 'Lavarte las manos con agua y jabón',
        effects: [
          { set: 'player', key: 'handsClean', value: true },
          { set: 'player', key: 'washedHands', value: true },
        ],
        anim: 'wash',
        sfx: 'water',
        duration: 1.6,
        message: 'Manos limpias: 20 segundos con jabón, incluyendo uñas y entre los dedos.',
        skill: 'cocina.higiene',
      },
      {
        id: 'wash_held',
        label: 'Lavar {held}',
        visible: { equipped: 'washable' },
        requires: [
          {
            any: [{ not: { equipped: 'pan' } }, { st: 'held', key: 'temp', lt: 90 }],
            why: 'Deja enfriar la sartén: el agua fría sobre metal muy caliente puede deformarla y soltar vapor que quema.',
            err: 'safety',
          },
        ],
        effects: [{ fx: 'washHeld' }],
        anim: 'wash',
        sfx: 'water',
        duration: 1.2,
        message: 'Lavaste {held}.',
        skill: 'cocina.higiene',
      },
    ],
  },
  {
    id: 'fridge',
    name: 'Refrigerador',
    description: 'Conserva los alimentos perecederos a menos de 4 °C.',
    tags: ['container', 'fridge'],
    model: 'fridge',
    knowledge: 'refrigerador',
    accepts: ['food'],
    initial: { open: false },
    actions: [...openable({ open: 'Abrir el refrigerador', close: 'Cerrar el refrigerador', sfx: 'fridge' }), storable({ label: 'Guardar {held} en el refrigerador', accepts: ['food'], needsOpen: true })],
  },
  {
    id: 'pantry',
    name: 'Alacena',
    description: 'Gabinete para alimentos no perecederos.',
    tags: ['container', 'pantry_box'],
    model: 'cabinet_upper',
    knowledge: 'alacena',
    accepts: ['pantry'],
    initial: { open: false },
    actions: [...openable({ open: 'Abrir la alacena', close: 'Cerrar la alacena', sfx: 'cabinet' }), storable({ label: 'Guardar {held} en la alacena', accepts: ['pantry'], needsOpen: true })],
  },
  {
    id: 'drawer',
    name: 'Cajón',
    description: 'Cajón de utensilios.',
    tags: ['container', 'drawer'],
    model: 'drawer',
    knowledge: 'cajon',
    accepts: ['utensil'],
    initial: { open: false },
    actions: [...openable({ open: 'Abrir {name}', close: 'Cerrar {name}', sfx: 'drawer' }), storable({ label: 'Guardar {held} en {name}', accepts: ['utensil'], needsOpen: true })],
  },
  {
    id: 'cabinet',
    name: 'Gabinete',
    description: 'Gabinete bajo la encimera.',
    tags: ['container', 'cabinet'],
    model: 'cabinet_lower',
    knowledge: 'gabinete',
    accepts: ['cookware', 'bowl', 'plate'],
    initial: { open: false },
    actions: [...openable({ open: 'Abrir {name}', close: 'Cerrar {name}', sfx: 'cabinet' }), storable({ label: 'Guardar {held} en {name}', accepts: ['cookware', 'bowl', 'plate'], needsOpen: true })],
  },
  {
    id: 'counter_spot',
    name: 'Encimera',
    description: 'Superficie de trabajo.',
    tags: ['counter'],
    model: 'none',
    knowledge: 'encimera',
    accepts: ['bowl', 'cookware', 'plate', 'food', 'utensil', 'pantry'],
    initial: {},
    actions: [
      {
        id: 'place',
        label: 'Dejar {held} en {name}',
        visible: { all: [{ slotted: 'self', empty: true }, { any: ['bowl', 'cookware', 'plate', 'food', 'utensil', 'pantry'].map((t) => ({ equipped: t })) }] },
        effects: [{ placeEquippedIn: 'self' }],
        anim: 'place',
        sfx: 'place',
        duration: 0.4,
        message: 'Dejaste {held} en {name}.',
      },
    ],
  },
  {
    id: 'cutting_board',
    name: 'Tabla de cortar',
    description: 'Tabla de polietileno para cortar verduras.',
    tags: ['board'],
    model: 'cutting_board',
    knowledge: 'tabla_cortar',
    accepts: ['veg'],
    initial: { dirty: false },
    actions: [
      socketPlace({ label: 'Poner {held} en la tabla', tag: 'veg', message: '{held} sobre la tabla.' }),
      {
        id: 'wipe',
        label: 'Limpiar la tabla con {held}',
        visible: { all: [{ st: 'self', key: 'dirty', eq: true }, { equipped: 'sponge' }, { slotted: 'self', empty: true }] },
        effects: [{ set: 'self', key: 'dirty', value: false }],
        anim: 'wash',
        sfx: 'scrub',
        duration: 1,
        message: 'Tabla limpia y desinfectada.',
        skill: 'cocina.limpieza',
      },
    ],
  },
  {
    id: 'vegetable',
    name: 'Verdura',
    description: 'Ingrediente fresco.',
    tags: ['food', 'veg', 'washable'],
    model: 'veg',
    knowledge: 'verduras',
    initial: { washed: false, cut: 0, cutLabel: 'entero' },
    status: (s) => `${s.washed ? 'Lavado' : 'Sin lavar'} · ${s.cutLabel}`,
    actions: [
      pickable({ label: 'Tomar {name}', visible: { all: [{ loc: 'self', t: ['world', 'slot', 'in'] }] } }),
      {
        id: 'cut',
        label: 'Cortar {name}',
        visible: { all: [{ inSlotTagged: 'self', tag: 'board' }, { st: 'self', key: 'cut', lt: 3 }] },
        requires: [
          { equipped: 'knife', why: 'Necesitas el cuchillo en la mano para cortar.', err: 'tool' },
          {
            st: 'self',
            key: 'washed',
            eq: true,
            why: 'Lava este ingrediente antes de cortarlo: el cuchillo arrastra la tierra y las bacterias de la cáscara hacia el interior.',
            err: 'hygiene',
          },
        ],
        effects: [{ inc: 'self', key: 'cut', by: 1, max: 3 }, { fx: 'afterCut' }],
        anim: 'cut',
        sfx: 'chop',
        duration: 0.7,
        message: '{name}: {state:cutLabel}. Mantén los dedos en forma de garra, lejos del filo.',
        skill: 'cocina.corte',
      },
    ],
  },
  {
    id: 'egg',
    name: 'Huevo',
    description: 'Huevo de gallina fresco.',
    tags: ['food', 'egg'],
    model: 'egg',
    knowledge: 'huevo',
    initial: {},
    actions: [pickable({ label: 'Tomar {name}' })],
  },
  {
    id: 'bowl',
    name: 'Tazón',
    description: 'Tazón de acero para mezclar.',
    tags: ['bowl', 'washable'],
    model: 'bowl',
    knowledge: 'tazon',
    initial: { eggs: 0, beaten: 0, salt: 0, dirty: false },
    status: (s) => `Huevos: ${s.eggs} · Batido: ${Math.min(100, Number(s.beaten) * 25)}% · Sal: ${s.salt} g${s.dirty ? ' · sucio' : ''}`,
    actions: [
      {
        id: 'crack',
        label: 'Romper {held} en el tazón',
        visible: { all: [{ equipped: 'egg' }, { loc: 'self', t: ['world', 'slot'] }] },
        effects: [
          { consumeEquipped: true },
          { inc: 'self', key: 'eggs', by: 1 },
          { set: 'self', key: 'dirty', value: true },
          { set: 'player', key: 'handsClean', value: false },
          { emit: 'egg_cracked' },
        ],
        anim: 'use',
        sfx: 'crack',
        duration: 0.6,
        message: 'Huevo en el tazón, sin cascarón. Tocaste cascarón crudo: lávate las manos antes de tocar alimentos listos.',
        skill: 'cocina.tecnica',
      },
      {
        id: 'add_salt',
        label: 'Agregar una pizca de sal',
        visible: { all: [{ equipped: 'salt' }, { loc: 'self', t: ['world', 'slot'] }] },
        effects: [{ inc: 'self', key: 'salt', by: 0.5 }],
        anim: 'use',
        sfx: 'salt',
        duration: 0.4,
        message: 'Sal en el tazón: {state:salt} g en total (la receta pide ~1 g).',
        skill: 'cocina.medicion',
      },
      {
        id: 'beat',
        label: 'Batir con {held}',
        visible: { all: [{ any: [{ equipped: 'whisk' }, { equipped: 'fork' }] }, { loc: 'self', t: ['world', 'slot'] }] },
        requires: [{ st: 'self', key: 'eggs', gt: 0, why: 'El tazón está vacío: primero rompe los huevos.', err: 'order' }],
        effects: [
          { inc: 'self', key: 'beaten', by: 1, max: 4 },
          { fx: 'dirtyHeld' },
        ],
        anim: 'stir',
        sfx: 'whisk',
        duration: 0.8,
        message: 'Batiendo… claras y yemas se integran.',
        skill: 'cocina.tecnica',
      },
      pickable({ label: 'Tomar el tazón' }),
    ],
  },
  {
    id: 'salt_shaker',
    name: 'Salero',
    description: 'Sal de mesa.',
    tags: ['salt', 'pantry'],
    model: 'salt',
    knowledge: 'sal',
    initial: {},
    actions: [pickable({ label: 'Tomar el salero' })],
  },
  {
    id: 'oil_bottle',
    name: 'Botella de aceite',
    description: 'Aceite vegetal comestible.',
    tags: ['oil', 'pantry'],
    model: 'oil_bottle',
    knowledge: 'aceite',
    initial: {},
    actions: [
      pickable({ label: 'Tomar la botella de aceite' }),
      {
        id: 'measure',
        label: 'Medir 1 cucharada de aceite (15 ml)',
        visible: { all: [{ equipped: 'measure_spoon' }, { st: 'held', key: 'filled', eq: false }] },
        requires: [{ fn: 'reachable' }],
        effects: [{ set: 'held', key: 'filled', value: true }, { fx: 'dirtyHeld' }],
        anim: 'use',
        sfx: 'pour',
        duration: 0.6,
        message: 'Cuchara llena: 15 ml de aceite.',
        skill: 'cocina.medicion',
      },
    ],
  },
  {
    id: 'utensil',
    name: 'Utensilio',
    description: 'Utensilio de cocina.',
    tags: ['utensil'],
    model: 'utensil',
    knowledge: 'utensilios',
    initial: { dirty: false, filled: false },
    status: (s) => (s.dirty ? 'Sucio' : 'Limpio'),
    actions: [pickable({ label: 'Tomar {name}' })],
  },
  {
    id: 'pan',
    name: 'Sartén',
    description: 'Sartén de aluminio con antiadherente, 24 cm.',
    tags: ['pan', 'cookware', 'washable'],
    model: 'pan',
    knowledge: 'sarten',
    systems: ['pan_thermal', 'pan_cooking'],
    initial: {
      temp: 22,
      heatState: 'fría',
      oil: 0,
      veg: 0,
      tomato: false,
      onion: false,
      chile: false,
      vegDone: 0,
      eggs: 0,
      eggDone: 0,
      beaten: 0,
      salt: 0,
      burnt: 0,
      sinceStir: 0,
      stirs: 0,
      dirty: false,
      smoke: false,
    },
    status: (s) => {
      const t = Math.round(Number(s.temp));
      const parts = [`${s.heatState} (${t} °C)`];
      if (Number(s.oil) > 0) parts.push(`aceite ${s.oil} ml`);
      if (Number(s.veg) > 0) parts.push(`verdura ${Math.min(100, Math.round(Number(s.vegDone) * 100))}%`);
      if (Number(s.eggs) > 0) parts.push(`huevo: ${eggLevel(Number(s.eggDone))}`);
      if (Number(s.burnt) > 0.12) parts.push('¡se está quemando!');
      return parts.join(' · ');
    },
    actions: [
      pickable({ label: 'Tomar la sartén' }),
      {
        id: 'add_oil',
        label: 'Agregar la cucharada de aceite',
        visible: { all: [{ equipped: 'measure_spoon' }, { st: 'held', key: 'filled', eq: true }, { loc: 'self', t: ['slot', 'world'] }] },
        effects: [
          { inc: 'self', key: 'oil', by: 15 },
          { set: 'held', key: 'filled', value: false },
        ],
        anim: 'use',
        sfx: 'pour',
        duration: 0.5,
        message: 'Aceite en la sartén: {state:oil} ml.',
        skill: 'cocina.medicion',
      },
      {
        id: 'pour_oil',
        label: 'Echar un chorro de aceite (sin medir)',
        visible: { all: [{ equipped: 'oil' }, { loc: 'self', t: ['slot', 'world'] }] },
        effects: [{ inc: 'self', key: 'oil', by: 40 }],
        anim: 'use',
        sfx: 'pour',
        duration: 0.5,
        message: 'Echaste un chorro sin medir: unos 40 ml, más del doble de lo que pide la receta.',
        skill: 'cocina.medicion',
      },
      {
        id: 'add_veg',
        label: 'Agregar {held} a la sartén',
        visible: { all: [{ equipped: 'veg' }, { loc: 'self', t: ['slot', 'world'] }] },
        requires: [{ st: 'held', key: 'cut', gte: 3, why: 'Primero pica este ingrediente en la tabla de cortar.', err: 'order' }],
        effects: [{ fx: 'addVeg' }],
        anim: 'use',
        sfx: 'sizzle',
        duration: 0.5,
        message: 'Verdura a la sartén ({state:veg} de 3).',
        skill: 'cocina.tecnica',
      },
      {
        id: 'pour_eggs',
        label: 'Verter el huevo batido',
        visible: { all: [{ equipped: 'bowl' }, { st: 'held', key: 'eggs', gt: 0 }, { loc: 'self', t: ['slot', 'world'] }] },
        effects: [{ fx: 'pourEggs' }],
        anim: 'use',
        sfx: 'sizzle',
        duration: 0.7,
        message: 'Huevo en la sartén. Muévelo seguido para formar grumos suaves.',
        skill: 'cocina.tecnica',
      },
      {
        id: 'stir',
        label: 'Mover con {held}',
        visible: { all: [{ equipped: 'spatula' }, { any: [{ st: 'self', key: 'eggs', gt: 0 }, { st: 'self', key: 'veg', gt: 0 }] }] },
        effects: [
          { set: 'self', key: 'sinceStir', value: 0 },
          { inc: 'self', key: 'stirs', by: 1 },
          { fx: 'dirtyHeld' },
        ],
        anim: 'stir',
        sfx: 'stir',
        duration: 0.6,
        message: 'Mezclaste: {state:heatState}, {state:temp} °C.',
        skill: 'cocina.calor',
      },
    ],
  },
  {
    id: 'burner',
    name: 'Hornilla',
    description: 'Quemador de la estufa de gas.',
    tags: ['burner'],
    model: 'none',
    knowledge: 'estufa',
    accepts: ['cookware'],
    initial: { heat: 0 },
    status: (s) => `Flama: ${HEAT_LABEL[Number(s.heat)]}`,
    actions: [
      socketPlace({ label: 'Poner {held} en {name}', tag: 'cookware', message: '{held} sobre la hornilla.', skill: 'cocina.calor' }),
      ...([1, 2, 3] as const).map((h) => ({
        id: ['', 'heat_low', 'heat_med', 'heat_high'][h],
        label: `Flama ${HEAT_LABEL[h]}`,
        visible: { st: 'self', key: 'heat', ne: h },
        effects: [{ set: 'self', key: 'heat', value: h }],
        anim: 'use' as const,
        sfx: 'ignite',
        duration: 0.4,
        message: `Flama ${HEAT_LABEL[h]} en {name}.`,
        skill: 'cocina.calor',
      })),
      {
        id: 'heat_off',
        label: 'Apagar {name}',
        visible: { st: 'self', key: 'heat', gt: 0 },
        effects: [{ set: 'self', key: 'heat', value: 0 }],
        anim: 'use',
        sfx: 'click',
        duration: 0.3,
        message: '{name} apagada.',
        skill: 'cocina.calor',
      },
    ],
  },
  {
    id: 'plate',
    name: 'Plato',
    description: 'Plato de cerámica para servir.',
    tags: ['plate'],
    model: 'plate',
    knowledge: 'emplatado',
    initial: { served: false, quality: 0, verdict: '' },
    status: (s) => (s.served ? `Servido: ${s.verdict}` : 'Vacío'),
    actions: [
      {
        id: 'serve',
        label: 'Servir desde la sartén',
        visible: { all: [{ equipped: 'pan' }, panFood, { st: 'self', key: 'served', eq: false }] },
        effects: [{ fx: 'serveDish' }],
        anim: 'use',
        sfx: 'serve',
        duration: 0.8,
        message: 'Platillo servido: {state:verdict}.',
        skill: 'cocina.emplatado',
      },
      examine({ label: 'Probar y observar el platillo', visible: { st: 'self', key: 'served', eq: true }, message: '{state:verdict}' }),
    ],
  },
  {
    id: 'trash_bin',
    name: 'Bote de basura orgánica',
    description: 'Para residuos orgánicos.',
    tags: ['trash'],
    model: 'trash',
    knowledge: 'residuos',
    initial: {},
    actions: [
      {
        id: 'empty_pan',
        label: 'Tirar el contenido de la sartén',
        visible: { all: [{ equipped: 'pan' }, panFood] },
        effects: [{ fx: 'emptyPan' }],
        anim: 'use',
        sfx: 'trash',
        message: 'Contenido desechado. Puedes volver a intentarlo.',
      },
    ],
  },
  {
    id: 'kitchen_timer',
    name: 'Temporizador',
    description: 'Temporizador de cocina.',
    tags: ['timer'],
    model: 'timer',
    knowledge: 'temporizador',
    systems: ['timer'],
    initial: { remaining: 0, running: false, ringing: false },
    status: (s) => (s.ringing ? '¡Sonando!' : s.running ? `Faltan ${Math.ceil(Number(s.remaining))} s` : 'Detenido'),
    actions: [
      ...[30, 60, 120].map((sec) => ({
        id: `set_${sec}`,
        label: `Programar ${sec < 60 ? sec + ' s' : sec / 60 + ' min'}`,
        visible: { st: 'self', key: 'running', eq: false },
        effects: [
          { set: 'self', key: 'remaining', value: sec },
          { set: 'self', key: 'running', value: true },
          { set: 'self', key: 'ringing', value: false },
        ],
        anim: 'use' as const,
        sfx: 'click',
        info: true,
        message: `Temporizador: ${sec} s (tiempo de simulación).`,
      })),
      {
        id: 'stop',
        label: 'Detener / silenciar',
        visible: { any: [{ st: 'self', key: 'running', eq: true }, { st: 'self', key: 'ringing', eq: true }] },
        effects: [
          { set: 'self', key: 'running', value: false },
          { set: 'self', key: 'ringing', value: false },
          { set: 'self', key: 'remaining', value: 0 },
        ],
        anim: 'use',
        info: true,
        sfx: 'click',
        message: 'Temporizador detenido.',
      },
    ],
  },
  {
    id: 'scale',
    name: 'Báscula de cocina',
    description: 'Báscula digital (gramos).',
    tags: ['scale'],
    model: 'scale',
    knowledge: 'bascula',
    systems: ['scale'],
    accepts: ['food', 'bowl'],
    initial: { weight: 0 },
    status: (s) => `${s.weight} g`,
    actions: [
      {
        id: 'place',
        label: 'Pesar {held}',
        visible: { all: [{ slotted: 'self', empty: true }, { any: [{ equipped: 'food' }, { equipped: 'bowl' }] }] },
        effects: [{ placeEquippedIn: 'self' }, { emit: 'weighed' }],
        anim: 'place',
        sfx: 'beep',
        message: 'Báscula: {state:weight} g.',
        skill: 'cocina.medicion',
      },
    ],
  },
  {
    id: 'oven',
    name: 'Horno',
    description: 'Horno de gas bajo la estufa.',
    tags: ['oven'],
    model: 'none',
    knowledge: 'horno',
    systems: ['oven'],
    initial: { open: false, setpoint: 0, temp: 22 },
    status: (s) => `${Math.round(Number(s.temp))} °C${Number(s.setpoint) ? ` → ${s.setpoint} °C` : ' (apagado)'}`,
    actions: [
      ...openable({ open: 'Abrir el horno', close: 'Cerrar el horno', sfx: 'oven' }),
      {
        id: 'preheat',
        label: 'Precalentar a 180 °C',
        visible: { st: 'self', key: 'setpoint', eq: 0 },
        requires: [{ st: 'self', key: 'open', eq: false, why: 'Cierra la puerta del horno antes de encenderlo.', err: 'safety' }],
        effects: [{ set: 'self', key: 'setpoint', value: 180 }],
        anim: 'use',
        sfx: 'ignite',
        message: 'Horno precalentando a 180 °C.',
        skill: 'cocina.calor',
      },
      {
        id: 'oven_off',
        label: 'Apagar el horno',
        visible: { st: 'self', key: 'setpoint', gt: 0 },
        effects: [{ set: 'self', key: 'setpoint', value: 0 }],
        anim: 'use',
        sfx: 'click',
        message: 'Horno apagado.',
        skill: 'cocina.calor',
      },
    ],
  },
];

function burnerOf(w: World, inst: { loc: { t: string; slot?: string } }) {
  if (inst.loc.t !== 'slot' || !inst.loc.slot) return undefined;
  const b = w.get(inst.loc.slot);
  return b?.arch === 'burner' ? b : undefined;
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

export function registerKitchen(reg: Registry): void {
  for (const a of kitchenArchetypes) reg.arch(a);

  reg.system('pan_thermal', (w, pan, dt) => {
    const b = burnerOf(w, pan);
    const heat = Number(b?.state.heat ?? 0);
    const target = HEAT_TARGET[heat];
    const food = Number(pan.state.eggs) > 0 || Number(pan.state.veg) > 0;
    const k = (heat > 0 ? 0.1 : 0.035) / (food ? 1.25 : 1);
    const prev = Number(pan.state.temp);
    const t = prev + (target - prev) * (1 - Math.exp(-k * dt));
    w.setState(pan, 'temp', Math.round(t * 10) / 10);
    let hs: string;
    if (t > OVERHEAT_C) hs = 'sobrecalentada';
    else if (t >= 140) hs = 'caliente';
    else if (t < 40) hs = 'fría';
    else hs = target > t ? 'calentándose' : 'tibia';
    w.setState(pan, 'heatState', hs);
    w.setState(pan, 'smoke', t > 235);
  });

  reg.system('pan_cooking', (w, pan, dt) => {
    const s = pan.state;
    const T = Number(s.temp);
    const hasVeg = Number(s.veg) > 0;
    const hasEgg = Number(s.eggs) > 0;
    if (!hasVeg && !hasEgg) return;
    const oil = Number(s.oil);
    const since = Number(s.sinceStir) + dt;
    w.setState(pan, 'sinceStir', r3(since));
    if (hasVeg && T > 100) {
      let rate = 0.05 * ((T - 100) / 100);
      if (oil <= 0) rate *= 0.7;
      w.setState(pan, 'vegDone', r3(Number(s.vegDone) + rate * dt));
    }
    if (hasEgg && T > 62) {
      const rate = 0.05 * Math.pow((T - 62) / 140, 1.6);
      w.setState(pan, 'eggDone', r3(Number(s.eggDone) + rate * dt));
    }
    let burn = 0;
    if (T > 150 && since > 10) burn += 0.012 * ((T - 150) / 50);
    if (T > 240) burn += 0.03;
    if (oil <= 0 && T > 150) burn += 0.008;
    if (burn > 0) w.setState(pan, 'burnt', r3(Math.min(1, Number(s.burnt) + burn * dt)));
  });

  reg.system('timer', (w, t, dt) => {
    if (!t.state.running) return;
    const rem = Number(t.state.remaining) - dt;
    if (rem <= 0) {
      w.setState(t, 'remaining', 0);
      w.setState(t, 'running', false);
      w.setState(t, 'ringing', true);
      w.emit({ type: 'timer_done', obj: t.id });
    } else w.setState(t, 'remaining', r3(rem));
  });

  reg.system('scale', (w, sc) => {
    const occ = sc.state.occupant ? w.get(String(sc.state.occupant)) : undefined;
    w.setState(sc, 'weight', occ ? Number(occ.params.mass ?? 0) : 0);
  });

  reg.system('oven', (w, ov, dt) => {
    const sp = Number(ov.state.setpoint);
    const target = sp > 0 ? sp : 22;
    const k = ov.state.open ? 0.08 : 0.02;
    const t = Number(ov.state.temp) + (target - Number(ov.state.temp)) * (1 - Math.exp(-k * dt));
    w.setState(ov, 'temp', Math.round(t * 10) / 10);
  });

  reg.effect('washHeld', (w) => {
    const h = w.held();
    if (!h) return;
    w.setState(h, 'dirty', false);
    if (h.tags.includes('veg')) w.setState(h, 'washed', true);
  });

  reg.effect('dirtyHeld', (w) => {
    const h = w.held();
    if (h && 'dirty' in h.state) w.setState(h, 'dirty', true);
  });

  reg.effect('afterCut', (w, self) => {
    w.setState(self, 'cutLabel', CUT_LABEL[Number(self.state.cut)] ?? 'picado');
    const h = w.held();
    if (h) w.setState(h, 'dirty', true);
    if (self.loc.t === 'slot') w.setState(self.loc.slot, 'dirty', true);
  });

  reg.effect('addVeg', (w, pan) => {
    const h = w.held();
    if (!h) return;
    const n = Number(pan.state.veg);
    w.setState(pan, 'vegDone', r3((Number(pan.state.vegDone) * n) / (n + 1)));
    w.setState(pan, 'veg', n + 1);
    const kind = h.params.kind;
    if (kind) w.setState(pan, kind, true);
    w.moveTo(h, { t: 'gone' });
  });

  reg.effect('pourEggs', (w, pan) => {
    const bowl = w.held();
    if (!bowl) return;
    w.setState(pan, 'eggs', Number(pan.state.eggs) + Number(bowl.state.eggs));
    w.setState(pan, 'beaten', Number(bowl.state.beaten));
    w.setState(pan, 'salt', Number(pan.state.salt) + Number(bowl.state.salt));
    w.setState(pan, 'sinceStir', 0);
    w.setState(bowl, 'eggs', 0);
    w.setState(bowl, 'beaten', 0);
    w.setState(bowl, 'salt', 0);
    w.setState(bowl, 'dirty', true);
  });

  const clearPan = (w: World, pan: ReturnType<World['must']>) => {
    for (const k of ['oil', 'veg', 'vegDone', 'eggs', 'eggDone', 'beaten', 'salt', 'burnt', 'sinceStir', 'stirs']) w.setState(pan, k, 0);
    for (const k of ['tomato', 'onion', 'chile']) w.setState(pan, k, false);
    w.setState(pan, 'dirty', true);
  };

  reg.effect('serveDish', (w, plate) => {
    const pan = w.held();
    if (!pan) return;
    const keys = ['eggs', 'eggDone', 'veg', 'vegDone', 'burnt', 'salt', 'oil', 'beaten', 'tomato', 'onion', 'chile'];
    for (const k of keys) w.setState(plate, k, pan.state[k]);
    const rating = rateScrambledEggs(plate.state);
    w.setState(plate, 'served', true);
    w.setState(plate, 'quality', rating.quality);
    w.setState(plate, 'verdict', `${rating.label} (${rating.quality}/100). ${rating.notes[0] ?? ''}`);
    clearPan(w, pan);
    w.emit({ type: 'served', obj: plate.id });
  });

  reg.effect('emptyPan', (w) => {
    const pan = w.held();
    if (pan) clearPan(w, pan);
  });

  reg.cond('burnerOnEmpty', (w) => {
    for (const b of w.withTag('burner')) if (Number(b.state.heat) > 0 && !b.state.occupant) return { ok: true };
    return { ok: false };
  });
}
