/**
 * Casa Interactiva: plomería básica (llave que gotea) y límites de seguridad eléctrica.
 */
import type { Archetype } from '../sim/types';
import type { Registry } from '../sim/World';
import { examine, openable, pickable, storable } from './components';

const VALVE_LABEL: Record<string, string> = { open: 'abierta', half: 'parcialmente abierta', closed: 'cerrada' };

export const houseArchetypes: Archetype[] = [
  {
    id: 'angle_valve',
    name: 'Llave de paso del lavabo',
    description: 'Válvula de ángulo bajo el lavabo que corta el agua al mueble.',
    tags: ['valve'],
    model: 'angle_valve',
    knowledge: 'llave_paso',
    initial: { pos: 'open' },
    status: (s) => `Llave de paso: ${VALVE_LABEL[String(s.pos)]}`,
    actions: [
      {
        id: 'close',
        label: 'Cerrar la llave de paso',
        visible: { st: 'self', key: 'pos', ne: 'closed' },
        effects: [{ set: 'self', key: 'pos', value: 'closed' }],
        anim: 'crank',
        sfx: 'unscrew',
        message: 'Llave de paso cerrada (gira en sentido horario hasta el tope, sin forzar).',
        skill: 'hogar.seguridad',
      },
      {
        id: 'half',
        label: 'Abrir a medias (despacio)',
        visible: { st: 'self', key: 'pos', eq: 'closed' },
        effects: [{ set: 'self', key: 'pos', value: 'half' }],
        anim: 'crank',
        sfx: 'unscrew',
        message: 'Llave de paso parcialmente abierta: el agua entra poco a poco y el aire sale sin golpes.',
        skill: 'hogar.plomeria',
      },
      {
        id: 'open',
        label: 'Abrir por completo',
        visible: { st: 'self', key: 'pos', eq: 'half' },
        effects: [{ set: 'self', key: 'pos', value: 'open' }],
        anim: 'crank',
        sfx: 'unscrew',
        message: 'Llave de paso abierta por completo.',
        skill: 'hogar.plomeria',
      },
    ],
  },
  {
    id: 'faucet',
    name: 'Llave del lavabo',
    description: 'Llave de compresión con manija, tuerca del vástago y empaque de hule.',
    tags: ['faucet'],
    model: 'faucet',
    knowledge: 'llave_lavabo',
    systems: ['faucet_drip'],
    initial: { running: false, handle: true, nut: true, washer: 'worn', drips: 0, relieved: false, fixed: false, examined: false, sprayed: false },
    status: (s) => {
      const parts = [s.running ? 'abierta' : 'cerrada'];
      if (!s.handle) parts.push('sin manija');
      if (!s.nut) parts.push('vástago fuera');
      parts.push(s.washer === 'new' ? 'empaque nuevo' : s.washer === 'none' ? 'sin empaque' : 'empaque gastado');
      return parts.join(' · ');
    },
    actions: [
      examine({
        message: 'Gotea aun cerrada: el empaque de hule del vástago está gastado y ya no sella contra el asiento.',
        skill: 'hogar.plomeria',
      }),
      {
        id: 'open_tap',
        label: 'Abrir la llave del lavabo',
        visible: { all: [{ st: 'self', key: 'running', eq: false }, { st: 'self', key: 'handle', eq: true }] },
        effects: [{ set: 'self', key: 'running', value: true }, { fx: 'tapOpened' }],
        anim: 'use',
        sfx: 'water',
        message: '{state:tapMsg}',
        skill: 'hogar.plomeria',
      },
      {
        id: 'close_tap',
        label: 'Cerrar la llave del lavabo',
        visible: { all: [{ st: 'self', key: 'running', eq: true }, { st: 'self', key: 'handle', eq: true }] },
        effects: [{ set: 'self', key: 'running', value: false }, { fx: 'tapClosed' }],
        anim: 'use',
        sfx: 'click',
        message: '{state:tapMsg}',
        skill: 'hogar.plomeria',
      },
      {
        id: 'remove_handle',
        label: 'Quitar la manija (tornillo)',
        visible: { st: 'self', key: 'handle', eq: true },
        requires: [
          { equipped: 'screwdriver', why: 'Necesitas el desarmador en la mano.', err: 'tool' },
          { st: '$valve', key: 'pos', eq: 'closed', why: 'Cierra primero la llave de paso: si desarmas con presión, el agua sale a chorro.', err: 'safety' },
          { st: 'self', key: 'relieved', eq: true, why: 'Abre la llave del lavabo para liberar la presión que queda en la tubería antes de desarmar.', err: 'order' },
        ],
        effects: [{ set: 'self', key: 'handle', value: false }],
        anim: 'use',
        sfx: 'unscrew',
        message: 'Manija retirada. Guarda el tornillo en un lugar seguro (no en el desagüe).',
        skill: 'hogar.herramientas',
      },
      {
        id: 'remove_nut',
        label: 'Aflojar la tuerca del vástago',
        visible: { all: [{ st: 'self', key: 'handle', eq: false }, { st: 'self', key: 'nut', eq: true }, { st: 'self', key: 'washer', ne: 'new' }] },
        requires: [{ equipped: 'adjustable_wrench', why: 'La tuerca se afloja con la llave perica (ajustable).', err: 'tool' }],
        effects: [{ set: 'self', key: 'nut', value: false }],
        anim: 'crank',
        sfx: 'ratchet',
        message: 'Vástago fuera. Ves el empaque de hule deformado y agrietado.',
        skill: 'hogar.herramientas',
      },
      {
        id: 'remove_washer',
        label: 'Retirar el empaque gastado',
        visible: { all: [{ st: 'self', key: 'nut', eq: false }, { st: 'self', key: 'washer', eq: 'worn' }] },
        effects: [{ set: 'self', key: 'washer', value: 'none' }],
        anim: 'use',
        message: 'Empaque viejo fuera. Llévalo a la ferretería para comprar uno de la misma medida.',
        skill: 'hogar.plomeria',
      },
      {
        id: 'install_washer',
        label: 'Colocar el empaque nuevo',
        visible: { all: [{ st: 'self', key: 'nut', eq: false }, { st: 'self', key: 'washer', eq: 'none' }] },
        requires: [{ equipped: 'washer', why: 'Necesitas el empaque nuevo en la mano.', err: 'tool' }],
        effects: [{ set: 'self', key: 'washer', value: 'new' }, { consumeEquipped: true }],
        anim: 'use',
        message: 'Empaque nuevo colocado en el vástago.',
        skill: 'hogar.plomeria',
      },
      {
        id: 'install_nut',
        label: 'Apretar la tuerca del vástago',
        visible: { all: [{ st: 'self', key: 'nut', eq: false }, { st: 'self', key: 'washer', eq: 'new' }] },
        requires: [{ equipped: 'adjustable_wrench', why: 'Aprieta con la llave perica, firme pero sin forzar.', err: 'tool' }],
        effects: [{ set: 'self', key: 'nut', value: true }],
        anim: 'crank',
        sfx: 'ratchet',
        message: 'Vástago apretado: firme, sin exceso (el exceso daña el empaque nuevo).',
        skill: 'hogar.herramientas',
      },
      {
        id: 'install_handle',
        label: 'Colocar la manija',
        visible: { all: [{ st: 'self', key: 'handle', eq: false }, { st: 'self', key: 'nut', eq: true }] },
        requires: [{ equipped: 'screwdriver', why: 'Necesitas el desarmador.', err: 'tool' }],
        effects: [{ set: 'self', key: 'handle', value: true }, { set: 'self', key: 'running', value: false }],
        anim: 'use',
        sfx: 'unscrew',
        message: 'Manija colocada.',
        skill: 'hogar.herramientas',
      },
      {
        id: 'test',
        label: 'Probar: ¿sigue goteando?',
        visible: { all: [{ st: 'self', key: 'handle', eq: true }, { st: 'self', key: 'running', eq: false }, { st: 'self', key: 'washer', eq: 'new' }] },
        requires: [{ st: '$valve', key: 'pos', ne: 'closed', why: 'Abre la llave de paso (despacio) para poder probar.', err: 'order' }],
        effects: [{ set: 'self', key: 'fixed', value: true }, { emit: 'faucet_fixed' }],
        anim: 'inspect',
        message: 'Sin goteo: el empaque nuevo sella. ¡Reparación lista! Una gota por segundo son más de 2 000 litros al año.',
        skill: 'hogar.plomeria',
      },
    ],
  },
  {
    id: 'toolbox',
    name: 'Caja de herramientas',
    description: 'Caja con herramientas básicas del hogar.',
    tags: ['container'],
    model: 'toolbox',
    knowledge: 'herramientas_hogar',
    accepts: ['home_tool'],
    initial: { open: false },
    actions: [...openable({ open: 'Abrir la caja de herramientas', close: 'Cerrar la caja de herramientas', sfx: 'cabinet' }), storable({ label: 'Guardar {held}', accepts: ['home_tool'], needsOpen: true, skill: 'hogar.herramientas' })],
  },
  {
    id: 'home_tool',
    name: 'Herramienta',
    description: 'Herramienta manual.',
    tags: ['home_tool'],
    model: 'home_tool',
    knowledge: 'herramientas_hogar',
    initial: {},
    actions: [pickable({ label: 'Tomar: {name}', skill: 'hogar.herramientas' })],
  },
  {
    id: 'breaker_panel',
    name: 'Centro de carga (tablero eléctrico)',
    description: 'Tablero con interruptores termomagnéticos de la casa.',
    tags: ['panel'],
    model: 'breaker_panel',
    knowledge: 'tablero_electrico',
    initial: { examined: false },
    actions: [
      examine({
        label: 'Revisar el contacto quemado del pasillo',
        message:
          'Este contacto tiene marcas de quemadura. Reparar instalaciones eléctricas de 127/220 V NO es un ejercicio para principiantes: puede causar electrocución o incendio. Lo correcto: no usarlo, bajar su interruptor y llamar a un electricista calificado.',
        skill: 'hogar.seguridad',
      }),
      {
        id: 'cut_circuit',
        label: 'Bajar el interruptor de ese circuito',
        info: true,
        anim: 'use',
        sfx: 'click',
        effects: [{ set: 'self', key: 'circuitOff', value: true }],
        message: 'Circuito del pasillo apagado y señalizado "No usar". Siguiente paso: un electricista.',
        skill: 'hogar.seguridad',
      },
    ],
  },
];

export function registerHouse(reg: Registry): void {
  for (const a of houseArchetypes) reg.arch(a);

  reg.effect('tapOpened', (w, f) => {
    const valve = w.get(f.params.valve);
    if (valve?.state.pos === 'closed') {
      w.setState(f, 'relieved', true);
      w.setState(f, 'tapMsg', 'Sale un poco de agua y se detiene: presión liberada. Ya puedes desarmar.');
    } else w.setState(f, 'tapMsg', 'Sale agua normalmente.');
  });

  reg.effect('tapClosed', (w, f) => {
    w.setState(f, 'tapMsg', f.state.washer === 'new' ? 'Llave cerrada.' : 'Llave cerrada… pero sigue goteando.');
  });

  /** Goteo: depende del empaque y de la presión (llave de paso). */
  reg.system('faucet_drip', (w, f) => {
    const valve = w.get(f.params.valve);
    const pressure = valve?.state.pos === 'open' ? 1 : valve?.state.pos === 'half' ? 0.5 : 0;
    let drips = 0;
    if (pressure > 0 && f.state.washer !== 'new' && f.state.handle) drips = pressure;
    // Desarmado con presión: chorro de agua.
    const spraying = pressure > 0 && !f.state.nut;
    if (spraying) drips = 3;
    w.setState(f, 'drips', drips);
    w.setState(f, 'sprayed', !!f.state.sprayed || spraying);
  });
}
