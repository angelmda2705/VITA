/**
 * Taller de Electrónica: circuito LED con batería de 9 V en protoboard.
 * El sistema `circuit` calcula la corriente con la ley de Ohm cada tick:
 *   I = (V_batería − V_LED) / R,  con V_LED ≈ 2 V (LED rojo) y límite ≈ 20 mA.
 * Por encima de ~40 mA el LED se quema (consecuencia simulada, no decidida por la IA).
 */
import type { Archetype, Instance } from '../sim/types';
import type { Registry, World } from '../sim/World';
import { examine, pickable } from './components';

export const V_BAT = 9;
export const V_LED = 2;
export const BURN_MA = 40;

/** Corriente en mA para una resistencia dada (LED bien orientado). */
export function ledCurrent(ohms: number): number {
  return Math.round(((V_BAT - V_LED) / ohms) * 1000 * 10) / 10;
}

export const electronicsArchetypes: Archetype[] = [
  {
    id: 'resistor',
    name: 'Resistencia',
    description: 'Resistor de carbón de ¼ W.',
    tags: ['resistor'],
    model: 'resistor',
    knowledge: 'resistencia',
    initial: { measured: false },
    status: (s) => (s.measured ? 'Medida con el multímetro' : 'Sin medir'),
    actions: [
      examine({ label: 'Leer las bandas de color', message: '{name}. Bandas: {state:bands}.', skill: 'electronica.componentes' }),
      {
        id: 'measure',
        label: 'Medir con el multímetro (Ω)',
        visible: { st: 'self', key: 'measured', eq: false },
        requires: [{ has: 'multimeter', why: 'Necesitas llevar el multímetro.', err: 'tool' }],
        effects: [{ set: 'self', key: 'measured', value: true }],
        anim: 'inspect',
        sfx: 'beep',
        message: 'El multímetro en modo Ω marca {state:reading}. (Mide siempre fuera del circuito y sin energía.)',
        skill: 'electronica.medicion',
      },
      pickable({ label: 'Tomar: {name}', skill: 'electronica.componentes' }),
    ],
  },
  {
    id: 'led_part',
    name: 'LED rojo de 5 mm',
    description: 'Diodo emisor de luz rojo (≈2 V, 20 mA máx. continuo).',
    tags: ['led'],
    model: 'led',
    knowledge: 'led',
    initial: { burnt: false },
    status: (s) => (s.burnt ? 'Quemado (ennegrecido por dentro)' : 'Nuevo'),
    actions: [
      examine({ label: 'Examinar el LED', message: 'Pata larga = ánodo (+). Pata corta y borde plano = cátodo (−). Un LED solo conduce en un sentido.', skill: 'electronica.componentes' }),
      pickable({ label: 'Tomar: {name}', skill: 'electronica.componentes' }),
    ],
  },
  {
    id: 'battery_9v',
    name: 'Batería de 9 V',
    description: 'Batería alcalina de 9 V con broche.',
    tags: ['battery'],
    model: 'battery9v',
    knowledge: 'ley_ohm',
    initial: { measuredV: false },
    actions: [
      {
        id: 'measure_v',
        label: 'Medir el voltaje (V DC)',
        visible: { st: 'self', key: 'measuredV', eq: false },
        requires: [{ has: 'multimeter', why: 'Necesitas el multímetro.', err: 'tool' }],
        effects: [{ set: 'self', key: 'measuredV', value: true }],
        anim: 'inspect',
        sfx: 'beep',
        message: 'El multímetro en V DC marca 9.3 V: batería en buen estado (nueva da ~9.5 V).',
        skill: 'electronica.medicion',
      },
      pickable({ label: 'Tomar la batería' }),
    ],
  },
  {
    id: 'multimeter',
    name: 'Multímetro digital',
    description: 'Mide voltaje, corriente y resistencia.',
    tags: ['multimeter'],
    model: 'multimeter',
    knowledge: 'multimetro',
    initial: {},
    actions: [pickable({ label: 'Tomar el multímetro', skill: 'electronica.medicion' })],
  },
  {
    id: 'bb_socket',
    name: 'Posición del protoboard',
    description: 'Hileras de contactos del protoboard.',
    tags: ['socket'],
    model: 'bb_socket',
    knowledge: 'protoboard',
    accepts: ['resistor', 'led', 'battery'],
    initial: { reversed: false, everReversed: false },
    actions: [
      {
        id: 'place',
        label: 'Insertar {held} aquí',
        visible: { all: [{ slotted: 'self', empty: true }, { fn: 'heldFits' }, { not: { equipped: 'led' } }] },
        requires: [{ fn: 'socketPowerSafe', err: 'safety' }],
        effects: [{ placeEquippedIn: 'self' }],
        anim: 'place',
        sfx: 'click',
        message: 'Insertado en el protoboard.',
        skill: 'electronica.montaje',
      },
      {
        id: 'place_led',
        label: 'Insertar el LED: pata larga (+) hacia el lado positivo',
        visible: { all: [{ slotted: 'self', empty: true }, { equipped: 'led' }, { fn: 'heldFits' }] },
        requires: [{ fn: 'socketPowerSafe', err: 'safety' }],
        effects: [{ placeEquippedIn: 'self' }, { set: 'self', key: 'reversed', value: false }],
        anim: 'place',
        sfx: 'click',
        message: 'LED insertado con el ánodo hacia el positivo.',
        skill: 'electronica.montaje',
      },
      {
        id: 'place_led_rev',
        label: 'Insertar el LED: pata larga hacia el lado negativo',
        visible: { all: [{ slotted: 'self', empty: true }, { equipped: 'led' }, { fn: 'heldFits' }] },
        requires: [{ fn: 'socketPowerSafe', err: 'safety' }],
        effects: [{ placeEquippedIn: 'self' }, { set: 'self', key: 'reversed', value: true }, { set: 'self', key: 'everReversed', value: true }],
        anim: 'place',
        sfx: 'click',
        message: 'LED insertado con el ánodo hacia el negativo.',
        skill: 'electronica.montaje',
      },
    ],
  },
  {
    id: 'bb_switch',
    name: 'Interruptor deslizable',
    description: 'Abre o cierra el circuito.',
    tags: ['switch'],
    model: 'bb_switch',
    knowledge: 'protoboard',
    initial: { closed: false },
    status: (s) => (s.closed ? 'Cerrado (circuito energizado)' : 'Abierto'),
    actions: [
      {
        id: 'close',
        label: 'Cerrar el interruptor (encender)',
        visible: { st: 'self', key: 'closed', eq: false },
        effects: [{ set: 'self', key: 'closed', value: true }, { fx: 'circuitNow' }],
        anim: 'use',
        sfx: 'click',
        message: '{state:circuitMsg}',
        skill: 'electronica.montaje',
      },
      {
        id: 'open',
        label: 'Abrir el interruptor (apagar)',
        visible: { st: 'self', key: 'closed', eq: true },
        effects: [{ set: 'self', key: 'closed', value: false }, { fx: 'circuitNow' }],
        anim: 'use',
        sfx: 'click',
        message: 'Circuito abierto: ya no circula corriente.',
        skill: 'electronica.montaje',
      },
    ],
  },
  {
    id: 'circuit_board',
    name: 'Protoboard del circuito LED',
    description: 'Protoboard con batería, interruptor, resistencia y LED en serie.',
    tags: ['circuit'],
    model: 'breadboard',
    knowledge: 'ley_ohm',
    reach: 2,
    systems: ['circuit'],
    initial: { examined: false, calcDone: false, current: 0, ledOn: false, brightness: 0, burnt: false, everBurnt: false, measuredI: false, diagnosed: false },
    status: (s) => (s.ledOn ? `LED encendido · ${s.current} mA` : s.burnt ? 'LED quemado' : 'LED apagado'),
    actions: [
      examine({
        label: 'Ver el diagrama del circuito',
        message: 'Circuito en serie: (+) batería → interruptor → resistencia → LED (ánodo → cátodo) → (−) batería. La resistencia limita la corriente que pasa por el LED.',
        skill: 'electronica.componentes',
      }),
      {
        id: 'calc',
        label: 'Calcular la resistencia (ley de Ohm)',
        visible: { st: 'self', key: 'calcDone', eq: false },
        anim: 'inspect',
        skill: 'electronica.calculo',
        choice: {
          kind: 'concept',
          question: 'Batería 9 V, LED rojo ≈2 V y 20 mA. R = (9 − 2) / 0.020 = 350 Ω. ¿Qué resistencia de la bandeja usas?',
          options: [
            { id: 'r470', label: '470 Ω (el valor comercial disponible justo por encima de 350 Ω)', correct: true, feedback: 'Correcto: I = 7 / 470 ≈ 15 mA. Brilla bien y el LED trabaja holgado.', effects: [{ set: 'self', key: 'calcDone', value: true }] },
            { id: 'r330', label: '330 Ω (es el más cercano)', correct: false, feedback: 'Cercano, pero por debajo de 350 Ω: I ≈ 21 mA, un poco más del máximo. Se redondea hacia ARRIBA.' },
            { id: 'r10', label: '10 Ω (para que brille más)', correct: false, feedback: 'I = 7 / 10 = 700 mA: ¡35 veces el máximo! El LED se quemaría al instante.' },
            { id: 'r1k', label: '1 kΩ', correct: false, feedback: 'Funciona y es seguro (7 mA), pero brillaría poco. Hay una opción más adecuada.' },
          ],
        },
      },
      {
        id: 'measure_i',
        label: 'Medir la corriente (mA, en serie)',
        visible: { st: 'self', key: 'ledOn', eq: true },
        requires: [{ has: 'multimeter', why: 'Necesitas el multímetro.', err: 'tool' }],
        effects: [{ set: 'self', key: 'measuredI', value: true }],
        anim: 'inspect',
        sfx: 'beep',
        message: 'Multímetro en serie, escala mA: {state:current} mA. Compara con el cálculo: (9 − 2) / R.',
        skill: 'electronica.medicion',
      },
      {
        id: 'diagnose',
        label: 'Diagnosticar: ¿por qué no enciende?',
        visible: { all: [{ st: '$switch', key: 'closed', eq: true }, { st: 'self', key: 'ledOn', eq: false }, { st: 'self', key: 'diagnosed', eq: false }] },
        anim: 'inspect',
        skill: 'electronica.montaje',
        choice: {
          kind: 'concept',
          question: 'El interruptor está cerrado pero el LED no enciende. ¿Qué revisas primero?',
          options: [
            { id: 'polarity', label: 'La orientación del LED y que todo esté conectado en serie (incluida la batería)', correct: true, feedback: 'Bien: un LED al revés no conduce, y un circuito abierto no deja pasar corriente. Si el LED está ennegrecido, se quemó: cámbialo.', effects: [{ set: 'self', key: 'diagnosed', value: true }] },
            { id: 'more', label: 'Poner una resistencia más chica para que llegue más corriente', correct: false, feedback: 'Si el circuito está abierto o el LED al revés, no pasa corriente con ninguna resistencia. Y una más chica puede quemarlo.' },
            { id: 'battery2', label: 'Conectar otra batería en serie (18 V)', correct: false, feedback: 'Más voltaje no arregla una conexión abierta o un LED invertido, y aumenta el riesgo de quemarlo.' },
          ],
        },
      },
    ],
  },
  {
    id: 'parts_tray',
    name: 'Bandeja de componentes',
    description: 'Bandeja con compartimentos para componentes.',
    tags: ['container', 'tray'],
    model: 'parts_tray',
    accepts: ['resistor', 'led', 'battery', 'multimeter'],
    initial: {},
    actions: [
      {
        id: 'store',
        label: 'Regresar {held} a la bandeja',
        visible: { any: [{ equipped: 'resistor' }, { equipped: 'led' }, { equipped: 'battery' }, { equipped: 'multimeter' }] },
        effects: [{ storeEquippedIn: 'self' }],
        anim: 'place',
        sfx: 'place',
        message: 'Guardado en la bandeja.',
      },
    ],
  },
];

function occ(w: World, socketId: string | undefined): Instance | undefined {
  const s = socketId ? w.get(socketId) : undefined;
  return s?.state.occupant ? w.get(String(s.state.occupant)) : undefined;
}

export function registerElectronics(reg: Registry): void {
  for (const a of electronicsArchetypes) reg.arch(a);

  /** No se insertan componentes con el circuito energizado. */
  reg.cond('socketPowerSafe', (w, sock) => {
    const sw = sock.params.switch ? w.get(sock.params.switch) : undefined;
    if (sw?.state.closed) return { ok: false, why: 'Abre el interruptor antes de cambiar componentes: nunca se modifica un circuito energizado.' };
    return { ok: true };
  });

  reg.cond('heldFits', (w, sock) => {
    const h = w.held();
    return h && h.tags.includes(sock.params.accept) ? { ok: true } : { ok: false };
  });

  reg.effect('circuitNow', (w, sw) => {
    const c = sw.params.circuit ? w.get(sw.params.circuit) : undefined;
    if (c) evalCircuit(w, c);
  });

  reg.system('circuit', (w, c) => evalCircuit(w, c));
}

/** Calcula el estado eléctrico del circuito serie a partir de lo que hay en el protoboard. */
export function evalCircuit(w: World, c: Instance): void {
  const bat = occ(w, c.params.bat);
  const res = occ(w, c.params.res);
  const led = occ(w, c.params.led);
  const ledSock = c.params.led ? w.get(c.params.led) : undefined;
  const sw = c.params.switch ? w.get(c.params.switch) : undefined;
  const closed = !!sw?.state.closed && !!bat && !!res && !!led;
  let current = 0;
  let on = false;
  let msg = 'Interruptor cerrado.';
  if (!bat) msg = 'Interruptor cerrado, pero falta conectar la batería: el circuito está abierto.';
  else if (!res || !led) msg = 'Interruptor cerrado, pero el circuito está incompleto: falta la resistencia o el LED.';
  else if (closed) {
    if (led.state.burnt) msg = 'No enciende: el LED está quemado (ennegrecido). Cámbialo por uno nuevo.';
    else if (ledSock?.state.reversed) msg = 'No enciende: el LED está al revés y bloquea la corriente (un diodo conduce en un solo sentido).';
    else {
      current = ledCurrent(Number(res.params.ohms));
      if (current > BURN_MA) {
        w.setState(led, 'burnt', true);
        w.setState(c, 'everBurnt', true);
        msg = `¡Destello y olor a quemado! Con ${res.params.ohms} Ω pasaron ${current} mA: el LED se quemó. Abre el interruptor, retíralo y usa otra resistencia.`;
        current = 0;
      } else {
        on = true;
        msg = `¡El LED enciende! Corriente: ${current} mA (${current > 20 ? 'por encima de 20 mA: acorta su vida' : current < 10 ? 'brillo tenue' : 'brillo adecuado'}).`;
      }
    }
  }
  w.setState(c, 'current', current);
  w.setState(c, 'ledOn', on);
  w.setState(c, 'burnt', !!led?.state.burnt);
  w.setState(c, 'brightness', on ? Math.min(1, current / 20) : 0);
  if (sw) w.setState(sw, 'circuitMsg', msg);
}
