/**
 * Banco de motor didáctico (4 cilindros en línea) y bicicleta del Taller VITA.
 * El orden de ensamble y sus requisitos son reglas explícitas basadas en la práctica
 * general de armado de motores; los valores reales dependen del manual de cada motor.
 */
import type { ActionDef, Archetype, Cond } from '../sim/types';
import type { Registry } from '../sim/World';
import { examine, pickable } from './components';

const E = (key: string, eq: boolean | number = true): Cond => ({ st: 'self', key, eq });

function stage(o: {
  id: string;
  label: string;
  visible: Cond[];
  part?: string;
  tool?: string;
  hasTool?: string;
  requires?: Cond[];
  set: string;
  message: string;
  skill: string;
  inc?: boolean;
  anim?: ActionDef['anim'];
  sfx?: string;
}): ActionDef {
  const req: Cond[] = [];
  if (o.part) req.push({ equipped: o.part, why: `Necesitas tener en la mano la pieza correcta (${o.part.replace(/_/g, ' ')}).`, err: 'identification' });
  if (o.tool) req.push({ equipped: o.tool, why: `Necesitas la herramienta adecuada en la mano (${o.tool.replace(/_/g, ' ')}).`, err: 'tool' });
  if (o.hasTool) req.push({ has: o.hasTool, why: `Te falta llevar contigo: ${o.hasTool.replace(/_/g, ' ')}.`, err: 'tool' });
  req.push(...(o.requires ?? []));
  return {
    id: o.id,
    label: o.label,
    visible: { all: o.visible },
    requires: req,
    effects: [o.inc ? { inc: 'self', key: o.set, by: 1, max: 4 } : { set: 'self', key: o.set, value: true }, ...(o.part ? [{ consumeEquipped: true as const }] : [])],
    anim: o.anim ?? 'use',
    sfx: o.sfx ?? 'unscrew',
    duration: 0.9,
    message: o.message,
    skill: o.skill,
  };
}

export const engineArchetypes: Archetype[] = [
  {
    id: 'engine_stand',
    name: 'Motor en el banco',
    description: 'Bloque de un motor didáctico de 4 cilindros en línea montado en un soporte giratorio.',
    tags: ['engine'],
    model: 'engine_stand',
    knowledge: 'motor_combustion',
    reach: 2.4,
    initial: {
      inspected: false,
      bearingsLubed: false,
      crank: false,
      mainCaps: false,
      pistons: 0,
      rods: false,
      oilPan: false,
      gasket: false,
      head: false,
      headTorqued: false,
      cam: false,
      timing: false,
      belt: false,
      turned: false,
      plugs: false,
      oil: false,
      running: false,
    },
    status: (s) => {
      if (s.running) return 'Funcionando: admisión → compresión → expansión → escape';
      const parts = [s.crank && 'cigüeñal', Number(s.pistons) > 0 && `${s.pistons}/4 pistones`, s.head && 'cabeza', s.cam && 'árbol de levas', s.belt && 'banda', s.oilPan && 'cárter', s.plugs && 'bujías'].filter(Boolean);
      return parts.length ? 'Montado: ' + parts.join(', ') : 'Bloque desnudo';
    },
    actions: [
      examine({ label: 'Inspeccionar el bloque', message: 'Bloque limpio, cilindros bruñidos con rayado cruzado y conductos destapados. Listo para ensamblar.', skill: 'motor.componentes' }),
      stage({
        id: 'lube',
        label: 'Lubricar los metales de bancada',
        visible: [E('bearingsLubed', false)],
        tool: 'oil_can',
        set: 'bearingsLubed',
        message: 'Metales lubricados con aceite de ensamble: protegen el primer giro antes de que la bomba dé presión.',
        skill: 'motor.ensamble',
      }),
      stage({
        id: 'install_crank',
        label: 'Instalar el cigüeñal',
        visible: [E('crank', false)],
        part: 'crankshaft',
        requires: [{ st: 'self', key: 'bearingsLubed', eq: true, why: 'Lubrica primero los metales: sin lubricación de montaje se rayan en el primer giro.', err: 'order' }],
        set: 'crank',
        message: 'Cigüeñal asentado sobre sus metales.',
        skill: 'motor.ensamble',
        sfx: 'thud',
      }),
      {
        id: 'torque_mains',
        label: 'Apretar las tapas de bancada',
        visible: { all: [E('crank'), E('mainCaps', false)] },
        requires: [{ equipped: 'torque_wrench', why: 'Las tapas de bancada se aprietan con torquímetro al par del fabricante.', err: 'tool' }],
        anim: 'crank',
        sfx: 'ratchet',
        skill: 'motor.ensamble',
        choice: {
          kind: 'concept',
          question: '¿En qué orden se aprietan las tapas de bancada?',
          options: [
            { id: 'center', label: 'Del centro hacia los extremos, en dos o tres etapas', correct: true, feedback: 'Correcto: del centro hacia afuera y por etapas, para que el cigüeñal asiente sin torcerse.', effects: [{ set: 'self', key: 'mainCaps', value: true }] },
            { id: 'end', label: 'De un extremo al otro, de una sola vez', correct: false, feedback: 'Apretar de un extremo al otro de golpe puede deformar los apoyos y frenar el cigüeñal.' },
            { id: 'any', label: 'En cualquier orden, lo importante es el par final', correct: false, feedback: 'El orden importa: una presión dispareja puede dejar el cigüeñal trabado.' },
          ],
        },
      },
      stage({
        id: 'install_piston',
        label: 'Insertar pistón con biela ({state:pistons}/4)',
        visible: [E('mainCaps'), { st: 'self', key: 'pistons', lt: 4 }],
        part: 'piston',
        hasTool: 'ring_compressor',
        set: 'pistons',
        inc: true,
        message: 'Pistón dentro del cilindro, con los anillos comprimidos. Puntas de anillos desfasadas.',
        skill: 'motor.ensamble',
      }),
      stage({
        id: 'torque_rods',
        label: 'Apretar las tapas de biela',
        visible: [{ st: 'self', key: 'pistons', eq: 4 }, E('rods', false)],
        tool: 'torque_wrench',
        set: 'rods',
        message: 'Bielas apretadas al par especificado. Gira el cigüeñal: debe moverse suave.',
        skill: 'motor.ensamble',
        anim: 'crank',
        sfx: 'ratchet',
      }),
      stage({
        id: 'install_oil_pan',
        label: 'Instalar el cárter',
        visible: [E('rods'), E('oilPan', false)],
        part: 'oil_pan',
        set: 'oilPan',
        message: 'Cárter instalado con su junta: aquí se almacenará el aceite.',
        skill: 'motor.componentes',
      }),
      stage({
        id: 'install_gasket',
        label: 'Colocar la junta de cabeza',
        visible: [E('rods'), E('gasket', false)],
        part: 'head_gasket',
        set: 'gasket',
        message: 'Junta de cabeza colocada con los orificios alineados.',
        skill: 'motor.componentes',
      }),
      stage({
        id: 'install_head',
        label: 'Montar la cabeza (culata)',
        visible: [E('rods'), E('head', false)],
        part: 'cylinder_head',
        requires: [{ st: 'self', key: 'gasket', eq: true, why: 'Falta la junta de cabeza: sin ella se mezclarían combustión, aceite y anticongelante.', err: 'order' }],
        set: 'head',
        message: 'Cabeza montada sobre la junta.',
        skill: 'motor.ensamble',
        sfx: 'thud',
      }),
      {
        id: 'torque_head',
        label: 'Apretar los tornillos de la cabeza',
        visible: { all: [E('head'), E('headTorqued', false)] },
        requires: [{ equipped: 'torque_wrench', why: 'La cabeza se aprieta con torquímetro y en secuencia.', err: 'tool' }],
        anim: 'crank',
        sfx: 'ratchet',
        skill: 'motor.ensamble',
        choice: {
          kind: 'concept',
          question: '¿Cómo se aprietan los tornillos de la cabeza?',
          options: [
            { id: 'spiral', label: 'En espiral desde el centro hacia afuera y en varias etapas', correct: true, feedback: 'Exacto: así la junta sella parejo y la cabeza no se tuerce.', effects: [{ set: 'self', key: 'headTorqued', value: true }] },
            { id: 'side', label: 'Primero todos los de un lado y luego los del otro', correct: false, feedback: 'Así la cabeza se deforma y la junta puede fugar.' },
            { id: 'once', label: 'Cada tornillo al par final de una sola vez', correct: false, feedback: 'Hacerlo de una vez no reparte la presión: se aprieta por etapas.' },
          ],
        },
      },
      stage({
        id: 'install_cam',
        label: 'Instalar el árbol de levas',
        visible: [E('headTorqued'), E('cam', false)],
        part: 'camshaft',
        set: 'cam',
        message: 'Árbol de levas en sus apoyos. Gira a la mitad de velocidad del cigüeñal.',
        skill: 'motor.componentes',
      }),
      {
        id: 'align_timing',
        label: 'Sincronizar la distribución',
        visible: { all: [E('cam'), E('timing', false)] },
        anim: 'inspect',
        skill: 'motor.sincronizacion',
        choice: {
          kind: 'concept',
          question: 'Antes de colocar la banda de distribución, ¿qué debes hacer?',
          options: [
            { id: 'marks', label: 'Alinear las marcas de tiempo del cigüeñal y del árbol de levas', correct: true, feedback: 'Correcto: con las marcas alineadas, las válvulas abren en el momento exacto.', effects: [{ set: 'self', key: 'timing', value: true }] },
            { id: 'plugs', label: 'Apretar las bujías', correct: false, feedback: 'Las bujías no tienen que ver con la sincronización mecánica.' },
            { id: 'nothing', label: 'Nada: la banda se acomoda sola al arrancar', correct: false, feedback: 'Falso: en muchos motores, una distribución fuera de tiempo hace chocar válvulas y pistones.' },
          ],
        },
      },
      stage({
        id: 'install_belt',
        label: 'Colocar la banda de distribución',
        visible: [E('cam'), E('belt', false)],
        part: 'timing_belt',
        requires: [{ st: 'self', key: 'timing', eq: true, why: 'Alinea primero las marcas de tiempo: si no, las válvulas pueden chocar con los pistones.', err: 'order' }],
        set: 'belt',
        message: 'Banda colocada y tensada.',
        skill: 'motor.sincronizacion',
      }),
      stage({
        id: 'turn_by_hand',
        label: 'Girar el motor a mano (2 vueltas)',
        visible: [E('belt'), E('turned', false)],
        tool: 'torque_wrench',
        set: 'turned',
        message: 'Dos vueltas completas a mano: nada choca y las marcas vuelven a alinearse. ✔',
        skill: 'motor.sincronizacion',
        anim: 'crank',
        sfx: 'ratchet',
      }),
      stage({
        id: 'install_plugs',
        label: 'Instalar las bujías',
        visible: [E('headTorqued'), E('plugs', false)],
        part: 'spark_plugs',
        set: 'plugs',
        message: 'Cuatro bujías instaladas: darán la chispa en el tiempo de combustión.',
        skill: 'motor.componentes',
      }),
      stage({
        id: 'fill_oil',
        label: 'Llenar de aceite',
        visible: [E('oilPan'), E('oil', false)],
        tool: 'oil_can',
        set: 'oil',
        message: 'Aceite al nivel correcto en la varilla.',
        skill: 'motor.ensamble',
        sfx: 'pour',
      }),
      {
        id: 'start',
        label: 'Arrancar el motor (banco de pruebas)',
        visible: { all: [E('running', false)] },
        requires: [
          { all: [E('belt'), E('plugs'), E('oilPan'), E('headTorqued')], why: 'El motor no está completo: faltan piezas por instalar.', err: 'order' },
          { st: 'self', key: 'oil', eq: true, why: '¡Nunca arranques un motor sin aceite! Los metales se funden en segundos.', err: 'safety' },
          { st: 'self', key: 'turned', eq: true, why: 'Antes del primer arranque gira el motor a mano para comprobar que nada choca.', err: 'order' },
        ],
        effects: [{ set: 'self', key: 'running', value: true }, { emit: 'engine_started' }],
        anim: 'push',
        sfx: 'ignite',
        message: '¡El motor arranca! Observa los pistones: orden de encendido 1-3-4-2.',
        skill: 'motor.ciclo',
      },
      {
        id: 'stop',
        label: 'Apagar el motor',
        visible: E('running'),
        effects: [{ set: 'self', key: 'running', value: false }],
        anim: 'push',
        sfx: 'click',
        message: 'Motor apagado.',
        skill: 'motor.ciclo',
      },
      {
        id: 'explain_cycle',
        label: 'Explicar el ciclo de cuatro tiempos',
        visible: E('running'),
        anim: 'inspect',
        skill: 'motor.ciclo',
        choice: {
          kind: 'concept',
          question: '¿En qué tiempo del ciclo se produce el trabajo que mueve el motor?',
          options: [
            { id: 'adm', label: 'Admisión', correct: false, feedback: 'En la admisión el pistón baja y entra la mezcla: consume energía.' },
            { id: 'comp', label: 'Compresión', correct: false, feedback: 'En la compresión el pistón sube y aprieta la mezcla: consume energía.' },
            { id: 'exp', label: 'Combustión-expansión', correct: true, feedback: 'Correcto: la presión de los gases empuja el pistón; es el único tiempo que produce trabajo.', effects: [{ set: 'self', key: 'cycleExplained', value: true }] },
          ],
        },
      },
    ],
  },
  ...(
    [
      ['crankshaft', 'Cigüeñal', 'Eje con codos que convierte el movimiento de los pistones en giro.'],
      ['piston', 'Pistón con biela', 'Pistón de aluminio con anillos, unido a su biela.'],
      ['cylinder_head', 'Cabeza (culata)', 'Tapa del motor con válvulas y cámaras de combustión.'],
      ['head_gasket', 'Junta de cabeza', 'Sello multicapa entre bloque y cabeza.'],
      ['camshaft', 'Árbol de levas', 'Eje con levas que abre las válvulas.'],
      ['timing_belt', 'Banda de distribución', 'Banda dentada que sincroniza cigüeñal y árbol de levas.'],
      ['oil_pan', 'Cárter', 'Depósito inferior de aceite.'],
      ['spark_plugs', 'Juego de bujías', 'Cuatro bujías que producen la chispa.'],
    ] as const
  ).map(
    ([tag, name, description]): Archetype => ({
      id: 'part_' + tag,
      name,
      description,
      tags: ['engine_part', tag],
      model: 'engine_part',
      knowledge: 'motor_combustion',
      initial: {},
      actions: [pickable({ label: 'Tomar: {name}', skill: 'motor.componentes' })],
    }),
  ),
  {
    id: 'shop_tool',
    name: 'Herramienta',
    description: 'Herramienta del taller.',
    tags: ['tool'],
    model: 'shop_tool',
    knowledge: 'torque',
    initial: {},
    actions: [pickable({ label: 'Tomar: {name}' })],
  },
  {
    id: 'parts_shelf',
    name: 'Estante de refacciones',
    description: 'Estante con las piezas del motor didáctico.',
    tags: ['container'],
    model: 'parts_shelf',
    accepts: ['engine_part', 'tool'],
    initial: {},
    actions: [{ id: 'store', label: 'Guardar {held} en el estante', visible: { any: [{ equipped: 'engine_part' }, { equipped: 'tool' }] }, effects: [{ storeEquippedIn: 'self' }], anim: 'place', sfx: 'place', message: 'Guardado en el estante.' }],
  },
];

// ───────────────────────────── BICICLETA ─────────────────────────────

export const bikeArchetypes: Archetype[] = [
  {
    id: 'bicycle',
    name: 'Bicicleta de práctica',
    description: 'Bicicleta urbana con freno en V y rueda trasera de cierre rápido. La llanta trasera está ponchada.',
    tags: ['bike'],
    model: 'bicycle',
    knowledge: 'bicicleta',
    reach: 2.2,
    accepts: ['bike_wheel'],
    initial: { brakeOpen: false, qrOpen: false, examined: false, spun: false },
    status: (s) => `Freno: ${s.brakeOpen ? 'abierto' : 'cerrado'} · Cierre rápido: ${s.qrOpen ? 'abierto' : 'cerrado'}`,
    actions: [
      examine({ label: 'Examinar la bicicleta', message: 'La llanta trasera está aplastada: al apretarla, se hunde por completo. Hay que reparar la cámara.', skill: 'bici.componentes' }),
      {
        id: 'open_brake',
        label: 'Abrir el freno trasero',
        visible: { st: 'self', key: 'brakeOpen', eq: false },
        effects: [{ set: 'self', key: 'brakeOpen', value: true }],
        anim: 'use',
        sfx: 'click',
        message: 'Freno en V abierto: ahora la llanta pasa entre las zapatas.',
        skill: 'bici.desmontaje',
      },
      {
        id: 'close_brake',
        label: 'Cerrar el freno trasero',
        visible: { all: [{ st: 'self', key: 'brakeOpen', eq: true }, { slotted: 'self' }] },
        effects: [{ set: 'self', key: 'brakeOpen', value: false }],
        anim: 'use',
        sfx: 'click',
        message: 'Freno cerrado. Comprueba que frena antes de rodar.',
        skill: 'bici.inflado',
      },
      {
        id: 'open_qr',
        label: 'Abrir la palanca de cierre rápido',
        visible: { st: 'self', key: 'qrOpen', eq: false },
        effects: [{ set: 'self', key: 'qrOpen', value: true }],
        anim: 'use',
        sfx: 'click',
        message: 'Palanca abierta: la rueda queda libre en las punteras.',
        skill: 'bici.desmontaje',
      },
      {
        id: 'close_qr',
        label: 'Cerrar la palanca de cierre rápido',
        visible: { all: [{ st: 'self', key: 'qrOpen', eq: true }, { slotted: 'self' }] },
        effects: [{ set: 'self', key: 'qrOpen', value: false }],
        anim: 'use',
        sfx: 'click',
        message: 'Palanca cerrada con firmeza: debe dejar marca en la palma al cerrarla.',
        skill: 'bici.inflado',
      },
      {
        id: 'mount_wheel',
        label: 'Montar la rueda en las punteras',
        visible: { all: [{ slotted: 'self', empty: true }, { equipped: 'bike_wheel' }] },
        requires: [
          { st: 'held', key: 'tireOn', eq: true, why: 'Primero monta la llanta en el rin.', err: 'order' },
          { st: 'held', key: 'pressure', gte: 40, why: 'Infla la llanta (40–65 psi) antes de montar la rueda.', err: 'order' },
          { st: 'self', key: 'qrOpen', eq: true, why: 'Abre la palanca de cierre rápido para que entre el eje.', err: 'order' },
        ],
        effects: [{ placeEquippedIn: 'self' }],
        anim: 'place',
        sfx: 'place',
        message: 'Rueda montada, centrada en las punteras.',
        skill: 'bici.inflado',
      },
      {
        id: 'spin',
        label: 'Girar la rueda para comprobar',
        visible: { all: [{ slotted: 'self' }, { st: 'self', key: 'qrOpen', eq: false }, { st: 'self', key: 'brakeOpen', eq: false }] },
        requires: [{ fn: 'bikeReady', err: 'procedure' }],
        effects: [{ set: 'self', key: 'spun', value: true }, { emit: 'bike_ok' }],
        anim: 'inspect',
        sfx: 'whisk',
        message: 'La rueda gira derecha, sin rozar, y el freno detiene la rueda. ¡Reparación completa!',
        skill: 'bici.inflado',
      },
    ],
  },
  {
    id: 'bike_wheel',
    name: 'Rueda trasera',
    description: 'Rin con llanta y cámara.',
    tags: ['bike_wheel', 'bulky'],
    model: 'bike_wheel',
    knowledge: 'bicicleta',
    bulky: true,
    initial: { tireOn: true, tubeIn: true, pressure: 0 },
    status: (s) => `${s.tireOn ? 'Llanta montada' : 'Llanta fuera'} · ${s.tubeIn ? 'cámara dentro' : 'sin cámara'} · ${s.pressure} psi`,
    actions: [
      {
        id: 'remove',
        label: 'Sacar la rueda',
        visible: { loc: 'self', t: 'slot' },
        requires: [
          { st: '$bike', key: 'brakeOpen', eq: true, why: 'Abre el freno trasero: la llanta no pasa entre las zapatas.', err: 'order' },
          { st: '$bike', key: 'qrOpen', eq: true, why: 'Abre la palanca de cierre rápido para liberar el eje.', err: 'order' },
          { fn: 'canCarry' },
        ],
        effects: [{ pickup: 'self' }],
        anim: 'pickup',
        sfx: 'place',
        message: 'Rueda fuera de la bicicleta.',
        skill: 'bici.desmontaje',
      },
      pickable({ label: 'Tomar la rueda', visible: { loc: 'self', t: ['world', 'in'] } }),
      {
        id: 'lever_off',
        label: 'Desmontar la llanta con los desmontadores',
        visible: { all: [{ st: 'self', key: 'tireOn', eq: true }, { not: { loc: 'self', t: 'slot' } }] },
        requires: [
          { equipped: 'tire_lever', why: 'Usa los desmontadores de plástico: un desarmador perfora la cámara y raya el rin.', err: 'tool' },
          { st: 'self', key: 'pressure', eq: 0, why: 'Desinfla por completo antes de desmontar la llanta.', err: 'order' },
        ],
        effects: [{ set: 'self', key: 'tireOn', value: false }],
        anim: 'use',
        sfx: 'unscrew',
        message: 'Una ceja de la llanta quedó fuera del rin.',
        skill: 'bici.desmontaje',
      },
      {
        id: 'take_tube',
        label: 'Sacar la cámara',
        visible: { all: [{ st: 'self', key: 'tireOn', eq: false }, { st: 'self', key: 'tubeIn', eq: true }] },
        requires: [{ fn: 'canCarry' }],
        effects: [{ set: 'self', key: 'tubeIn', value: false }, { fx: 'tubeOut' }],
        anim: 'pickup',
        message: 'Cámara fuera. Revisa también el interior de la llanta: a veces queda una espina clavada.',
        skill: 'bici.reparacion',
      },
      {
        id: 'insert_tube',
        label: 'Meter la cámara reparada',
        visible: { all: [{ equipped: 'bike_tube' }, { st: 'self', key: 'tubeIn', eq: false }] },
        requires: [{ st: 'held', key: 'patched', eq: true, why: 'Primero repara la cámara: sigue ponchada.', err: 'order' }],
        effects: [{ set: 'self', key: 'tubeIn', value: true }, { consumeEquipped: true }],
        anim: 'place',
        message: 'Cámara dentro, con la válvula en su orificio.',
        skill: 'bici.reparacion',
      },
      {
        id: 'seat_tire',
        label: 'Montar la llanta a mano',
        visible: { all: [{ st: 'self', key: 'tireOn', eq: false }, { st: 'self', key: 'tubeIn', eq: true }] },
        effects: [{ set: 'self', key: 'tireOn', value: true }],
        anim: 'use',
        message: 'Llanta montada a mano, sin pellizcar la cámara.',
        skill: 'bici.reparacion',
      },
      {
        id: 'pump',
        label: 'Inflar con la bomba (+15 psi)',
        visible: { all: [{ st: 'self', key: 'tireOn', eq: true }, { st: 'self', key: 'tubeIn', eq: true }] },
        requires: [
          { equipped: 'pump', why: 'Necesitas la bomba en la mano.', err: 'tool' },
          { fn: 'tubeRepaired', err: 'order' },
          { st: 'self', key: 'pressure', lt: 60, why: 'Ya está en el rango recomendado (40–65 psi, marcado en el costado). Más presión puede reventarla.', err: 'physics' },
        ],
        effects: [{ inc: 'self', key: 'pressure', by: 15, max: 65 }],
        anim: 'crank',
        sfx: 'hiss',
        duration: 1,
        message: 'Presión: {state:pressure} psi (recomendado 40–65).',
        skill: 'bici.inflado',
      },
      {
        id: 'deflate',
        label: 'Desinflar por completo',
        visible: { st: 'self', key: 'pressure', gt: 0 },
        effects: [{ set: 'self', key: 'pressure', value: 0 }],
        anim: 'use',
        sfx: 'hiss',
        message: 'Llanta desinflada.',
        skill: 'bici.desmontaje',
      },
    ],
  },
  {
    id: 'bike_tube',
    name: 'Cámara',
    description: 'Tubo de hule que contiene el aire.',
    tags: ['bike_tube'],
    model: 'bike_tube',
    knowledge: 'bicicleta',
    systems: ['glue_dry'],
    initial: { pressure: 0, holeFound: false, sanded: false, glued: false, glueT: 0, glueDry: false, patched: false, spare: false },
    status: (s) => (s.patched ? 'Parchada' : s.glued ? (s.glueDry ? 'Pegamento listo (mate)' : 'Pegamento secando…') : s.holeFound ? 'Agujero localizado' : 'Ponchada'),
    actions: [
      pickable({ label: 'Tomar la cámara', visible: { loc: 'self', t: ['world', 'slot'] } }),
      {
        id: 'inflate_bit',
        label: 'Inflarla un poco (para buscar la fuga)',
        visible: { all: [{ not: { loc: 'self', t: 'in' } }, { st: 'self', key: 'pressure', eq: 0 }, { st: 'self', key: 'patched', eq: false }] },
        requires: [{ equipped: 'pump', why: 'Necesitas la bomba.', err: 'tool' }],
        effects: [{ set: 'self', key: 'pressure', value: 5 }],
        anim: 'crank',
        sfx: 'hiss',
        message: 'Cámara con un poco de aire. Ahora busca por dónde se escapa.',
        skill: 'bici.reparacion',
      },
      {
        id: 'sand',
        label: 'Lijar alrededor del agujero',
        visible: { all: [{ not: { loc: 'self', t: 'in' } }, { st: 'self', key: 'holeFound', eq: true }, { st: 'self', key: 'sanded', eq: false }] },
        requires: [{ equipped: 'patch_kit', why: 'La lija viene en el kit de parches.', err: 'tool' }],
        effects: [{ set: 'self', key: 'sanded', value: true }, { set: 'self', key: 'pressure', value: 0 }],
        anim: 'use',
        sfx: 'scrub',
        message: 'Zona lijada y limpia: el pegamento se adhiere mejor a una superficie áspera.',
        skill: 'bici.reparacion',
      },
      {
        id: 'glue',
        label: 'Aplicar pegamento vulcanizante',
        visible: { all: [{ not: { loc: 'self', t: 'in' } }, { st: 'self', key: 'sanded', eq: true }, { st: 'self', key: 'glued', eq: false }] },
        requires: [{ equipped: 'patch_kit', why: 'Necesitas el kit de parches.', err: 'tool' }],
        effects: [{ set: 'self', key: 'glued', value: true }, { set: 'self', key: 'glueT', value: 0 }],
        anim: 'use',
        message: 'Pegamento aplicado. Espera a que se vuelva mate antes de poner el parche.',
        skill: 'bici.reparacion',
      },
      {
        id: 'patch',
        label: 'Colocar el parche y presionar',
        visible: { all: [{ not: { loc: 'self', t: 'in' } }, { st: 'self', key: 'glued', eq: true }, { st: 'self', key: 'patched', eq: false }] },
        requires: [
          { equipped: 'patch_kit', why: 'El parche está en el kit.', err: 'tool' },
          { st: 'self', key: 'glueDry', eq: true, why: 'El pegamento aún está húmedo y brillante: espera a que se vuelva mate (en VITA, unos 20 segundos).', err: 'order' },
        ],
        effects: [{ set: 'self', key: 'patched', value: true }],
        anim: 'use',
        message: 'Parche colocado y presionado con fuerza desde el centro hacia los bordes.',
        skill: 'bici.reparacion',
      },
    ],
  },
  {
    id: 'water_tub',
    name: 'Tina con agua',
    description: 'Recipiente con agua para localizar fugas.',
    tags: ['tub'],
    model: 'water_tub',
    knowledge: 'bicicleta',
    initial: {},
    actions: [
      {
        id: 'dunk',
        label: 'Sumergir {held} en el agua',
        visible: { equipped: 'bike_tube' },
        requires: [{ st: 'held', key: 'pressure', gt: 0, why: 'Infla un poco la cámara: sin aire no salen burbujas.', err: 'order' }],
        effects: [{ set: 'held', key: 'holeFound', value: true }],
        anim: 'wash',
        sfx: 'water',
        message: '¡Burbujas! Ahí está el agujero. Márcalo y seca la cámara.',
        skill: 'bici.reparacion',
      },
    ],
  },
];

export function registerEngineAndBike(reg: Registry): void {
  for (const a of [...engineArchetypes, ...bikeArchetypes]) reg.arch(a);

  reg.effect('tubeOut', (w, wheel) => {
    const tube = wheel.params.tube ? w.get(wheel.params.tube) : undefined;
    if (tube) w.pickup(tube);
  });

  reg.cond('tubeRepaired', (w, wheel) => {
    const tube = wheel.params.tube ? w.get(wheel.params.tube) : undefined;
    return tube?.state.patched ? { ok: true } : { ok: false, why: 'La cámara sigue ponchada: el aire se escaparía. Repárala primero.' };
  });

  reg.cond('bikeReady', (w, bike) => {
    const wheel = bike.state.occupant ? w.get(String(bike.state.occupant)) : undefined;
    if (!wheel) return { ok: false, why: 'No hay rueda montada.' };
    if (Number(wheel.state.pressure) < 40) return { ok: false, why: 'La llanta está baja de presión.' };
    return { ok: true };
  });

  reg.system('glue_dry', (w, tube, dt) => {
    if (!tube.state.glued || tube.state.glueDry) return;
    const t = Number(tube.state.glueT) + dt;
    w.setState(tube, 'glueT', Math.round(t * 10) / 10);
    if (t >= 20) w.setState(tube, 'glueDry', true);
  });
}
