/**
 * Arquetipos del Taller Mecánico VITA.
 *
 * Las reglas mecánicas de esta simulación son deliberadamente explícitas:
 *  - Los birlos se aflojan con la rueda apoyada (si no, la rueda gira).
 *  - Se retiran con el vehículo elevado.
 *  - El gato solo eleva en un punto reforzado.
 *  - El apriete final se hace en estrella y con la rueda en el piso.
 * Son reglas de un vehículo didáctico ("VITA-1"); los procedimientos reales varían.
 */
import type { Archetype } from '../sim/types';
import type { Registry } from '../sim/World';
import { examine, openable, pickable, socketPlace, storable, talk } from './components';

const LUG_LABEL: Record<string, string> = {
  tight: 'apretado de fábrica',
  loose: 'aflojado',
  removed: 'retirado',
  snug: 'ajustado a mano',
  torqued: 'apriete final',
};

/** Par de apriete de los birlos del VITA-1 (didáctico; consulta siempre el manual de tu vehículo). */
export const LUG_TORQUE = { min: 100, max: 120, spec: 110, over: 140 };

export const workshopArchetypes: Archetype[] = [
  {
    id: 'training_car',
    name: 'Auto didáctico VITA-1',
    description: 'Hatchback compacto de entrenamiento. Su llanta delantera izquierda está ponchada.',
    tags: ['car', 'vehicle'],
    model: 'car_hatch',
    knowledge: 'automovil',
    reach: 2.8,
    initial: { parkingBrake: false, hazards: false, lift: 0, examined: false, verified: false },
    status: (s) => `Freno de mano: ${s.parkingBrake ? 'puesto' : 'quitado'} · Intermitentes: ${s.hazards ? 'sí' : 'no'} · Elevación: ${s.lift}/3`,
    actions: [
      examine({
        label: 'Examinar el automóvil',
        message:
          'Recorres el auto con la vista: la llanta delantera izquierda está aplastada contra el piso. Las otras tres se ven normales. Revisa cada rueda para confirmarlo.',
        skill: 'auto.componentes',
      }),
      {
        id: 'manual',
        label: 'Consultar el manual del vehículo',
        info: true,
        anim: 'inspect',
        effects: [{ emit: 'manual' }],
        message: 'Abriste el manual del VITA-1.',
      },
      {
        id: 'brake_on',
        label: 'Poner freno de mano',
        visible: { st: 'self', key: 'parkingBrake', eq: false },
        effects: [{ set: 'self', key: 'parkingBrake', value: true }],
        anim: 'use',
        sfx: 'brake',
        duration: 0.6,
        message: 'Freno de mano puesto y transmisión en "P". El auto no puede rodar.',
        skill: 'auto.seguridad',
      },
      {
        id: 'brake_off',
        label: 'Quitar freno de mano',
        visible: { st: 'self', key: 'parkingBrake', eq: true },
        requires: [
          {
            st: 'self',
            key: 'lift',
            eq: 0,
            why: '¡Nunca quites el freno de mano con el auto levantado! Podría rodar y caerse del gato.',
            err: 'safety',
          },
        ],
        effects: [{ set: 'self', key: 'parkingBrake', value: false }],
        anim: 'use',
        sfx: 'brake',
        message: 'Freno de mano quitado.',
        skill: 'auto.seguridad',
      },
      {
        id: 'hazards_on',
        label: 'Encender luces intermitentes',
        visible: { st: 'self', key: 'hazards', eq: false },
        effects: [{ set: 'self', key: 'hazards', value: true }],
        anim: 'use',
        sfx: 'click',
        message: 'Intermitentes encendidas: avisas a los demás que el vehículo está detenido.',
        skill: 'auto.seguridad',
      },
      {
        id: 'hazards_off',
        label: 'Apagar luces intermitentes',
        visible: { st: 'self', key: 'hazards', eq: true },
        effects: [{ set: 'self', key: 'hazards', value: false }],
        anim: 'use',
        sfx: 'click',
        message: 'Intermitentes apagadas.',
      },
      {
        id: 'final_check',
        label: 'Inspección final de la rueda',
        visible: { st: 'self', key: 'verified', eq: false },
        requires: [
          { st: 'self', key: 'lift', eq: 0, why: 'El vehículo sigue elevado. Bájalo antes de la inspección final.', err: 'order' },
          { fn: 'mountedWheelOk', err: 'procedure' },
          { fn: 'lugsTorqued', err: 'order' },
        ],
        effects: [
          { set: 'self', key: 'verified', value: true },
          { emit: 'verified' },
        ],
        anim: 'inspect',
        duration: 0.8,
        message:
          'Inspección correcta: rueda de repuesto montada, cinco birlos con apriete final en estrella y el auto en el piso. En la vida real, vuelve a revisar el apriete tras unos kilómetros y repara la llanta ponchada.',
        skill: 'auto.inspeccion',
      },
    ],
  },
  {
    id: 'work_bay',
    name: 'Zona de trabajo (bahía 1)',
    description: 'Letrero de la bahía de trabajo.',
    tags: ['sign'],
    model: 'bay_sign',
    knowledge: 'zona_segura',
    initial: { evaluated: false },
    actions: [
      {
        id: 'evaluate',
        label: 'Evaluar el lugar de trabajo',
        visible: { st: 'self', key: 'evaluated', eq: false },
        anim: 'inspect',
        skill: 'auto.seguridad',
        choice: {
          kind: 'decision',
          question: '¿Dónde es seguro cambiar la llanta del VITA-1?',
          options: [
            {
              id: 'flat',
              label: 'Aquí, en la bahía 1: piso de concreto plano, firme y seco.',
              correct: true,
              feedback: 'Correcto. Una superficie plana, firme y seca evita que el auto ruede o que el gato se hunda o resbale.',
              effects: [{ set: 'self', key: 'evaluated', value: true }],
            },
            {
              id: 'ramp',
              label: 'En la rampa de acceso: así el auto queda más alto.',
              correct: false,
              feedback: 'En una pendiente el auto puede rodar y el gato inclinarse. Busca siempre una superficie plana.',
            },
            {
              id: 'wet',
              label: 'Junto a la fosa de lavado, aunque el piso esté mojado.',
              correct: false,
              feedback: 'Un piso mojado o resbaloso puede hacer que el gato se deslice. Elige un piso seco y firme.',
            },
          ],
        },
      },
    ],
  },
  {
    id: 'wheel',
    name: 'Rueda',
    description: 'Conjunto de rin y llanta.',
    tags: ['wheel', 'tire'],
    model: 'wheel',
    knowledge: 'rueda',
    bulky: true,
    initial: { pressure: 32, flat: false, examined: false, pressureChecked: false, fastenersIdentified: false },
    status: (s) => (s.flat ? 'Llanta ponchada' : `Llanta en buen estado${s.pressureChecked ? ` · ${s.pressure} psi` : ''}`),
    actions: [
      examine({
        id: 'examine',
        label: 'Examinar {name}',
        visible: { st: 'self', key: 'flat', eq: true },
        message: 'La llanta está ponchada: el costado está aplastado y el rin casi toca el piso. Esta es la rueda dañada.',
        skill: 'auto.componentes',
        emit: 'flat_identified',
      }),
      examine({
        id: 'examine_ok',
        label: 'Examinar {name}',
        visible: { st: 'self', key: 'flat', eq: false },
        message: 'El dibujo de la llanta y el costado se ven en buen estado.',
        skill: 'auto.componentes',
      }),
      {
        id: 'identify_fasteners',
        label: 'Identificar elementos de fijación',
        visible: { all: [{ loc: 'self', t: 'slot' }, { st: 'self', key: 'fastenersIdentified', eq: false }] },
        anim: 'inspect',
        skill: 'auto.componentes',
        choice: {
          kind: 'identify',
          question: '¿Qué sujeta la rueda al cubo del vehículo?',
          options: [
            {
              id: 'lugs',
              label: 'Los cinco birlos (tuercas de rueda) del centro del rin.',
              correct: true,
              feedback: 'Exacto: cinco birlos roscados sujetan el rin contra el cubo. Son los que aflojarás con la llave de cruz.',
              effects: [{ set: 'self', key: 'fastenersIdentified', value: true }],
            },
            {
              id: 'fender',
              label: 'Los tornillos de la salpicadera.',
              correct: false,
              feedback: 'Esos tornillos sujetan piezas de la carrocería, no la rueda.',
            },
            {
              id: 'valve',
              label: 'El pivote de la válvula de aire.',
              correct: false,
              feedback: 'La válvula solo sirve para inflar o desinflar la llanta; no sujeta nada.',
            },
          ],
        },
      },
      {
        id: 'check_pressure',
        label: 'Medir presión con el manómetro',
        visible: { st: 'self', key: 'flat', eq: false },
        requires: [{ fn: 'reachable' }, { equipped: 'gauge', why: 'Necesitas el manómetro (medidor de presión) en la mano.', err: 'tool' }],
        effects: [{ set: 'self', key: 'pressureChecked', value: true }],
        anim: 'inspect',
        sfx: 'hiss',
        duration: 0.8,
        message: 'Presión medida: {state:pressure} psi. El VITA-1 pide 32 psi en frío: está correcta.',
        skill: 'auto.inspeccion',
      },
      {
        id: 'remove',
        label: 'Retirar la rueda del cubo',
        visible: { loc: 'self', t: 'slot' },
        requires: [
          { fn: 'lugsRemovedFromHub', err: 'order' },
          { st: '$car', key: 'lift', gte: 2, why: 'La rueda aún toca el piso. Eleva más el vehículo para poder sacarla.', err: 'order' },
          { fn: 'canCarry' },
        ],
        effects: [{ pickup: 'self' }],
        anim: 'pickup',
        sfx: 'thud',
        duration: 0.8,
        message: 'Retiraste la rueda. Es pesada: cárgala con ambas manos y apóyala de lado en el piso.',
        skill: 'auto.desmontaje',
      },
      pickable({ label: 'Tomar {name}', visible: { loc: 'self', t: ['world', 'in'] } }),
    ],
  },
  {
    id: 'hub',
    name: 'Cubo de rueda',
    description: 'Pieza giratoria del vehículo donde se monta el rin.',
    tags: ['hub'],
    model: 'none',
    knowledge: 'cubo',
    accepts: ['wheel'],
    initial: { lastLoosen: -1, lastTorque: -1 },
    actions: [
      socketPlace({
        label: 'Montar {held} en el cubo',
        tag: 'wheel',
        requires: [
          {
            st: '$car',
            key: 'lift',
            gte: 2,
            why: 'Falta altura: una llanta inflada es más alta que la ponchada. Eleva más el vehículo.',
            err: 'order',
          },
        ],
        effects: [{ set: 'self', key: 'lastTorque', value: -1 }],
        message: 'Rueda alineada con los espárragos y montada en el cubo.',
        skill: 'auto.montaje',
      }),
    ],
  },
  {
    id: 'lug_nut',
    name: 'Birlo',
    description: 'Tuerca que sujeta el rin al cubo.',
    tags: ['lug'],
    model: 'lug_nut',
    knowledge: 'birlo',
    reach: 1.6,
    initial: { state: 'tight' },
    status: (s) => `Birlo: ${LUG_LABEL[String(s.state)] ?? s.state}`,
    actions: [
      {
        id: 'loosen',
        label: 'Aflojar {name} (¼ de vuelta)',
        visible: { all: [{ st: 'self', key: 'state', eq: 'tight' }, { slotted: '$hub' }] },
        requires: [
          { equipped: 'lug_wrench', why: 'Necesitas la llave de cruz en la mano para aflojar el birlo.', err: 'tool' },
          {
            st: '$car',
            key: 'lift',
            eq: 0,
            why: 'La rueda está en el aire: al girar la llave, la rueda gira con ella. Afloja los birlos con la llanta apoyada en el piso, antes de elevar.',
            err: 'order',
          },
          { fn: 'starNext', args: { key: 'lastLoosen' }, err: 'order' },
        ],
        effects: [
          { set: 'self', key: 'state', value: 'loose' },
          { fx: 'markSeq', args: { key: 'lastLoosen' } },
        ],
        anim: 'crank',
        sfx: 'ratchet',
        duration: 0.9,
        gesture: { kind: 'rotate', dir: 'ccw', turns: 0.25, prompt: 'Gira la llave ¼ de vuelta en sentido antihorario para aflojar.' },
        message: '{name} aflojado. Solo ¼ de vuelta: todavía sostiene la rueda.',
        skill: 'auto.desmontaje',
      },
      {
        id: 'unscrew',
        label: 'Retirar {name}',
        visible: { st: 'self', key: 'state', eq: 'loose' },
        requires: [
          {
            st: '$car',
            key: 'lift',
            gte: 1,
            why: 'Primero eleva el vehículo: si retiras los birlos con el peso del auto sobre la rueda, ésta puede desprenderse de golpe.',
            err: 'order',
          },
        ],
        effects: [{ set: 'self', key: 'state', value: 'removed' }],
        anim: 'use',
        sfx: 'unscrew',
        duration: 0.6,
        message: '{name} retirado y guardado en la charola magnética.',
        skill: 'auto.desmontaje',
      },
      {
        id: 'thread',
        label: 'Colocar {name} a mano',
        visible: { all: [{ st: 'self', key: 'state', eq: 'removed' }, { slotted: '$hub' }] },
        effects: [{ set: 'self', key: 'state', value: 'snug' }],
        anim: 'use',
        sfx: 'unscrew',
        duration: 0.6,
        message: '{name} enroscado a mano hasta que asienta. Hacerlo a mano evita barrer la rosca.',
        skill: 'auto.montaje',
      },
      {
        id: 'torque',
        label: 'Apretar {name} (apriete final)',
        visible: { st: 'self', key: 'state', eq: 'snug' },
        requires: [
          { equipped: 'lug_wrench', why: 'El apriete final se da con la llave de cruz en la mano.', err: 'tool' },
          {
            st: '$car',
            key: 'lift',
            eq: 0,
            why: 'Con la rueda en el aire, la rueda gira y no puedes dar el apriete final. Baja el vehículo primero.',
            err: 'order',
          },
          { fn: 'starNext', args: { key: 'lastTorque' }, err: 'order' },
          { fn: 'torqueEnough', err: 'physics' },
        ],
        effects: [
          { set: 'self', key: 'state', value: 'torqued' },
          { set: 'self', key: 'torqueNm', value: { input: true, fallback: LUG_TORQUE.spec } },
          { fx: 'markSeq', args: { key: 'lastTorque' } },
          { fx: 'torqueResult' },
        ],
        anim: 'crank',
        sfx: 'ratchet',
        duration: 0.9,
        gesture: { kind: 'torque', dir: 'cw', target: [LUG_TORQUE.min, LUG_TORQUE.max], max: 180, rate: 1.25, prompt: 'Gira en sentido horario y suelta cuando la aguja esté en la franja verde (100–120 N·m).' },
        message: '{state:torqueMsg}',
        skill: 'auto.montaje',
      },
    ],
  },
  {
    id: 'scissor_jack',
    name: 'Gato de tijera',
    description: 'Gato mecánico que eleva el auto al girar su manivela.',
    tags: ['jack', 'tool', 'kit_tire'],
    model: 'scissor_jack',
    knowledge: 'gato',
    initial: { height: 0 },
    status: (s) => `Altura: ${s.height}/3`,
    actions: [
      pickable({
        label: 'Tomar el gato',
        extraRequires: [{ st: 'self', key: 'height', eq: 0, why: 'Baja el gato por completo antes de retirarlo.', err: 'safety' }],
        skill: 'auto.herramientas',
      }),
      {
        id: 'raise',
        label: 'Subir el gato (girar manivela)',
        visible: { loc: 'self', t: 'slot' },
        requires: [
          { fn: 'jackPointOk', err: 'safety' },
          { st: 'self', key: 'height', lt: 3, why: 'El gato llegó a su altura máxima segura.', err: 'physics' },
        ],
        effects: [
          { inc: 'self', key: 'height', by: 1, max: 3 },
          { fx: 'syncLift' },
        ],
        gesture: { kind: 'crank', dir: 'cw', turns: 2, prompt: 'Gira la manivela del gato en sentido horario (2 vueltas por nivel).' },
        anim: 'crank',
        sfx: 'jack',
        duration: 1.0,
        message: 'El gato sube. Elevación: {state:height}/3. Nunca te coloques debajo de un auto sostenido solo por un gato.',
        skill: 'auto.elevacion',
      },
      {
        id: 'lower',
        label: 'Bajar el gato',
        visible: { all: [{ loc: 'self', t: 'slot' }, { st: 'self', key: 'height', gt: 0 }] },
        effects: [
          { inc: 'self', key: 'height', by: -1, min: 0 },
          { fx: 'syncLift' },
        ],
        anim: 'crank',
        sfx: 'jack',
        duration: 0.8,
        message: 'El gato baja. Elevación: {state:height}/3.',
        skill: 'auto.elevacion',
      },
    ],
  },
  {
    id: 'lift_point',
    name: 'Punto bajo la carrocería',
    description: 'Lugar donde podría apoyarse el gato.',
    tags: ['liftpoint'],
    model: 'lift_marker',
    knowledge: 'punto_elevacion',
    accepts: ['jack'],
    initial: {},
    reach: 1.8,
    actions: [
      socketPlace({ label: 'Colocar el gato aquí', tag: 'jack', message: 'Gato colocado bajo: {name}.', skill: 'auto.elevacion' }),
    ],
  },
  {
    id: 'wheel_chock',
    name: 'Calza de rueda',
    description: 'Cuña de hule que impide que una rueda gire.',
    tags: ['chock', 'tool', 'shop_tool', 'kit_tire'],
    model: 'chock',
    knowledge: 'calza',
    initial: {},
    actions: [pickable({ label: 'Tomar la calza', skill: 'auto.herramientas' })],
  },
  {
    id: 'chock_spot',
    name: 'Junto a la rueda',
    description: 'Espacio para colocar una calza.',
    tags: ['chock_spot'],
    model: 'none',
    accepts: ['chock'],
    initial: {},
    actions: [socketPlace({ label: 'Calzar esta rueda', tag: 'chock', message: 'Calza colocada: {name}.', skill: 'auto.seguridad' })],
  },
  {
    id: 'lug_wrench',
    name: 'Llave de cruz',
    description: 'Llave en forma de cruz con dados de distintas medidas para birlos.',
    tags: ['lug_wrench', 'tool', 'kit_tire'],
    model: 'cross_wrench',
    knowledge: 'llave_cruz',
    initial: {},
    actions: [pickable({ label: 'Tomar la llave de cruz', skill: 'auto.herramientas' })],
  },
  {
    id: 'tire_gauge',
    name: 'Manómetro de llantas',
    description: 'Medidor de presión de aire.',
    tags: ['gauge', 'tool', 'shop_tool', 'kit_tire'],
    model: 'gauge',
    knowledge: 'manometro',
    initial: {},
    actions: [pickable({ label: 'Tomar el manómetro', skill: 'auto.herramientas' })],
  },
  {
    id: 'work_gloves',
    name: 'Guantes de trabajo',
    description: 'Guantes de carnaza para proteger las manos.',
    tags: ['gloves', 'ppe'],
    model: 'gloves',
    knowledge: 'epp',
    initial: {},
    actions: [
      {
        id: 'wear',
        label: 'Ponerse los guantes',
        visible: { loc: 'self', t: ['world', 'in', 'inv', 'slot'] },
        requires: [{ fn: 'reachable' }],
        effects: [
          { relocate: 'self', loc: { t: 'gone' } },
          { set: 'player', key: 'gloves', value: true },
        ],
        anim: 'use',
        message: 'Te pusiste los guantes: protegen de cortes, grasa y pellizcos.',
        skill: 'auto.seguridad',
      },
    ],
  },
  {
    id: 'car_trunk',
    name: 'Cajuela',
    description: 'Compartimento trasero con la rueda de repuesto y el kit de herramientas.',
    tags: ['container', 'trunk'],
    model: 'none',
    knowledge: 'cajuela',
    accepts: ['wheel', 'jack', 'lug_wrench'],
    initial: { open: false },
    actions: [
      ...openable({ open: 'Abrir la cajuela', close: 'Cerrar la cajuela', sfx: 'trunk' }),
      storable({ label: 'Guardar {held} en la cajuela', accepts: ['wheel', 'jack', 'lug_wrench'], needsOpen: true, skill: 'auto.herramientas' }),
    ],
  },
  {
    id: 'tool_rack',
    name: 'Tablero de herramientas',
    description: 'Panel perforado donde se cuelgan las herramientas del taller.',
    tags: ['container', 'rack'],
    model: 'tool_rack',
    knowledge: 'orden_taller',
    accepts: ['shop_tool'],
    initial: {},
    actions: [storable({ label: 'Colgar {held} en el tablero', accepts: ['shop_tool'], skill: 'auto.herramientas' })],
  },
  {
    id: 'static_tire',
    name: 'Rueda',
    description: 'Rueda fija del vehículo didáctico.',
    tags: ['tire'],
    model: 'none',
    knowledge: 'rueda',
    initial: { examined: false },
    actions: [
      examine({ label: 'Examinar {name}', message: 'Esta llanta tiene buena presión y el dibujo en buen estado.', skill: 'auto.componentes' }),
    ],
  },
  {
    id: 'npc',
    name: 'Instructor',
    description: 'Personaje de VITA.',
    tags: ['npc'],
    model: 'character',
    initial: {},
    reach: 2.4,
    actions: [talk()],
  },
  {
    id: 'door',
    name: 'Puerta',
    description: 'Puerta de acceso.',
    tags: ['door'],
    model: 'door',
    knowledge: 'puerta',
    initial: { open: false, locked: false },
    reach: 2.4,
    actions: [
      ...openable({ open: 'Abrir puerta', close: 'Cerrar puerta', sfx: 'door' }),
      {
        id: 'enter',
        label: 'Entrar: {name}',
        info: true,
        visible: { st: 'self', key: 'open', eq: true },
        requires: [{ fn: 'openHours' }],
        effects: [{ fx: 'travel', args: { to: { param: 'to' }, spawn: { param: 'spawn' } } }],
        message: 'Entrando…',
      },
    ],
  },
  {
    id: 'info_board',
    name: 'Cartel informativo',
    description: 'Cartel con información.',
    tags: ['sign'],
    model: 'poster',
    initial: {},
    actions: [
      {
        id: 'read',
        label: 'Leer {name}',
        info: true,
        anim: 'inspect',
        effects: [{ emit: 'read' }],
        message: '{name}',
      },
    ],
  },
];

export function registerWorkshop(reg: Registry): void {
  for (const a of workshopArchetypes) reg.arch(a);

  /** Patrón en estrella para 5 birlos: cada birlo siguiente está a dos posiciones del anterior. */
  /** Con poco par el birlo queda flojo: la rueda podría aflojarse al rodar. */
  reg.cond('torqueEnough', (w) => {
    if (w.input === null || w.input >= LUG_TORQUE.min) return { ok: true };
    return { ok: false, why: `Apriete insuficiente: ${Math.round(w.input)} N·m. El VITA-1 pide ${LUG_TORQUE.min}–${LUG_TORQUE.max} N·m; con menos, el birlo puede aflojarse al rodar. Vuelve a intentarlo.` };
  });

  reg.effect('torqueResult', (w, lug) => {
    const t = Number(lug.state.torqueNm);
    const over = t > LUG_TORQUE.max;
    w.setState(lug, 'overTorque', over);
    w.setState(
      lug,
      'torqueMsg',
      over
        ? `${lug.name} apretado a ${Math.round(t)} N·m: demasiado. El exceso estira el espárrago y puede deformar el disco de freno.`
        : `${lug.name} apretado a ${Math.round(t)} N·m: dentro de la especificación.`,
    );
  });

  reg.cond('starNext', (w, self, args) => {
    const hub = w.resolve('$hub', self);
    if (!hub) return { ok: false, why: 'Este birlo no está en un cubo.' };
    const key = String(args.key);
    const last = Number(hub.state[key] ?? -1);
    if (last < 0) return { ok: true };
    const n = Number(self.params.count ?? 5);
    const expected = (last + 2) % n;
    const pos = Number(self.params.pos);
    if (pos === expected) return { ok: true };
    return {
      ok: false,
      why: `Sigue el patrón en estrella: después del birlo ${last + 1} toca el ${expected + 1}, el opuesto. Así la rueda asienta pareja y no se deforma el rin.`,
    };
  });

  reg.effect('markSeq', (w, self, args) => {
    const hub = w.resolve('$hub', self);
    if (hub) w.setState(hub, String(args.key), Number(self.params.pos));
  });

  reg.cond('lugsRemovedFromHub', (w, self) => {
    if (self.loc.t !== 'slot') return { ok: true };
    const hubId = self.loc.slot;
    const left = [...w.instances.values()].filter((i) => i.arch === 'lug_nut' && i.params.hub === hubId && i.state.state !== 'removed');
    if (left.length === 0) return { ok: true };
    const tight = left.filter((l) => l.state.state === 'tight').length;
    return {
      ok: false,
      why:
        tight > 0
          ? `La rueda sigue sujeta por ${left.length} birlo(s); ${tight} aún apretado(s). Aflójalos con la llave de cruz (con la rueda en el piso) y luego retíralos.`
          : `La rueda sigue sujeta por ${left.length} birlo(s) aflojado(s). Retíralos antes de sacar la rueda.`,
    };
  });

  reg.cond('jackPointOk', (w, self) => {
    if (self.loc.t !== 'slot') return { ok: false, why: 'El gato no está colocado bajo el vehículo.' };
    const s = w.get(self.loc.slot);
    if (s?.tags.includes('liftpoint_ok')) return { ok: true };
    return { ok: false, why: s?.params.badWhy ?? 'Ese punto no soporta el peso del vehículo.' };
  });

  reg.effect('syncLift', (w, self) => {
    if (self.loc.t !== 'slot') return;
    const s = w.get(self.loc.slot);
    if (!s?.tags.includes('liftpoint_ok')) return;
    const car = w.get(s.params.car);
    if (car) w.setState(car, 'lift', Number(self.state.height));
  });

  reg.cond('lugsTorqued', (w, self) => {
    const hubId = self.params.hub;
    const lugs = [...w.instances.values()].filter((i) => i.arch === 'lug_nut' && i.params.hub === hubId);
    const pending = lugs.filter((l) => l.state.state !== 'torqued');
    if (pending.length === 0) return { ok: true };
    return { ok: false, why: `Faltan ${pending.length} birlo(s) por recibir el apriete final.` };
  });

  reg.cond('mountedWheelOk', (w, self) => {
    const hub = w.get(self.params.hub);
    const occ = hub?.state.occupant ? w.get(String(hub.state.occupant)) : undefined;
    if (!occ) return { ok: false, why: 'No hay ninguna rueda montada en el cubo.' };
    if (occ.state.flat) return { ok: false, why: 'Volviste a montar la llanta ponchada. Monta la rueda de repuesto.' };
    if (!occ.state.pressureChecked) return { ok: false, why: 'Mide la presión de la rueda de repuesto con el manómetro antes de darla por buena.' };
    return { ok: true };
  });

  /** Horarios de comercios: la hora del día se guarda en el estado del jugador. */
  reg.cond('openHours', (w, self) => {
    const open = self.params.opens ? Number(self.params.opens) : null;
    const close = self.params.closes ? Number(self.params.closes) : null;
    if (open === null || close === null) return { ok: true };
    const hour = Number(w.get('player')?.state.hour ?? 12);
    if (hour >= open && hour < close) return { ok: true };
    return { ok: false, why: `${self.name} está cerrado. Horario: ${open}:00 a ${close}:00. (Puedes adelantar la hora en Pausa → Ajustes.)` };
  });
}
