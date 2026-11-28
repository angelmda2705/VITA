/**
 * Centro de Primeros Auxilios: RCP de adulto con maniquí y DEA de entrenamiento.
 * Secuencia basada en las recomendaciones generales para personas sin formación
 * sanitaria (escena segura → respuesta → 911 y DEA → respiración → compresiones → DEA).
 * No sustituye un curso acreditado.
 */
import type { Archetype } from '../sim/types';
import type { Registry } from '../sim/World';
import { examine, openable, pickable } from './components';

const SAFE = { st: '$cord', key: 'live', eq: false, why: '¡Alto! Hay una extensión pelada conectada junto a la persona. Si la tocas, también te electrocutas. Primero haz segura la escena: desconéctala del contacto.', err: 'safety' as const };

export const firstAidArchetypes: Archetype[] = [
  {
    id: 'cpr_manikin',
    name: 'Maniquí de RCP',
    description: 'Maniquí de entrenamiento con sensor de profundidad de compresión. Representa a un adulto que se desplomó.',
    tags: ['manikin'],
    model: 'manikin',
    knowledge: 'rcp',
    reach: 1.9,
    accepts: ['aed'],
    initial: {
      examined: false,
      checkedResponse: false,
      helpCalled: false,
      breathingChecked: false,
      handsPlaced: false,
      rhythmOk: false,
      compressions: 0,
      cycles: 0,
      postShockCycles: 0,
      handedOver: false,
      emsArrived: false,
    },
    status: (s) => {
      if (s.handedOver) return 'Entregado a los paramédicos';
      const p = [`Compresiones: ${s.compressions}`, `ciclos: ${s.cycles}`];
      if (s.helpCalled) p.push('911 en camino');
      return p.join(' · ');
    },
    actions: [
      examine({ label: 'Observar a la persona (desde lejos)', message: 'Una persona adulta se desplomó y está en el piso, inmóvil. Junto a ella hay una extensión eléctrica pelada, conectada.', skill: 'auxilios.escena' }),
      {
        id: 'check_response',
        label: 'Tocar sus hombros y preguntar fuerte: "¿Me escucha?"',
        visible: { st: 'self', key: 'checkedResponse', eq: false },
        requires: [SAFE],
        effects: [{ set: 'self', key: 'checkedResponse', value: true }],
        anim: 'inspect',
        duration: 0.8,
        message: 'No responde ni se mueve. Pide ayuda de inmediato.',
        skill: 'auxilios.valoracion',
      },
      {
        id: 'call_911',
        label: 'Llamar al 911 (altavoz) y pedir el DEA',
        visible: { st: 'self', key: 'helpCalled', eq: false },
        requires: [SAFE, { st: 'self', key: 'checkedResponse', eq: true, why: 'Primero comprueba si responde: así le dices al 911 qué está pasando.', err: 'order' }],
        effects: [{ set: 'self', key: 'helpCalled', value: true }, { emit: 'ems_called' }],
        anim: 'talk',
        sfx: 'beep',
        duration: 0.8,
        message: '911: "Una ambulancia va en camino. ¿Hay un desfibrilador cerca? Tráigalo. Le voy a guiar." (Deja el teléfono en altavoz.)',
        skill: 'auxilios.ayuda',
      },
      {
        id: 'check_breathing',
        label: 'Revisar la respiración (máximo 10 segundos)',
        visible: { st: 'self', key: 'breathingChecked', eq: false },
        requires: [SAFE, { st: 'self', key: 'checkedResponse', eq: true, why: 'Primero comprueba si responde.', err: 'order' }],
        effects: [{ set: 'self', key: 'breathingChecked', value: true }],
        anim: 'inspect',
        duration: 1,
        message: 'Miras el pecho 10 segundos: no respira con normalidad, solo da bocanadas aisladas (respiración agónica). Eso NO es respirar: inicia RCP.',
        skill: 'auxilios.valoracion',
      },
      {
        id: 'place_hands',
        label: 'Colocar las manos para comprimir',
        visible: { st: 'self', key: 'handsPlaced', eq: false },
        requires: [SAFE, { st: 'self', key: 'breathingChecked', eq: true, why: 'Antes de comprimir, comprueba que no respira con normalidad (máx. 10 s).', err: 'order' }],
        anim: 'inspect',
        skill: 'auxilios.rcp',
        choice: {
          kind: 'identify',
          question: '¿Dónde colocas el talón de la mano?',
          options: [
            { id: 'sternum', label: 'En el centro del pecho, sobre la mitad inferior del esternón, con la otra mano encima', correct: true, feedback: 'Correcto: brazos rectos, hombros sobre las manos.', effects: [{ set: 'self', key: 'handsPlaced', value: true }] },
            { id: 'left', label: 'A la izquierda, sobre el corazón', correct: false, feedback: 'No: el corazón se comprime entre el esternón y la columna. Las manos van al centro del pecho.' },
            { id: 'belly', label: 'Sobre la boca del estómago', correct: false, feedback: 'Ahí no se comprime el corazón y puedes lesionar órganos. Centro del pecho, mitad inferior del esternón.' },
          ],
        },
      },
      {
        id: 'set_rhythm',
        label: 'Elegir ritmo y profundidad',
        visible: { all: [{ st: 'self', key: 'handsPlaced', eq: true }, { st: 'self', key: 'rhythmOk', eq: false }] },
        anim: 'inspect',
        skill: 'auxilios.rcp',
        choice: {
          kind: 'concept',
          question: '¿Cómo deben ser las compresiones en un adulto?',
          options: [
            { id: 'ok', label: '100 a 120 por minuto, de 5 a 6 cm, dejando que el pecho regrese', correct: true, feedback: 'Exacto: fuerte, rápido y sin interrupciones. Un buen ritmo es el de "La Macarena" o "Stayin\' Alive".', effects: [{ set: 'self', key: 'rhythmOk', value: true }] },
            { id: 'slow', label: '60 por minuto, de 2 cm, para no lastimar', correct: false, feedback: 'Muy lento y superficial: no mueve la sangre. Una costilla se recupera; un cerebro sin oxígeno, no.' },
            { id: 'fast', label: 'Lo más rápido posible, sin dejar subir el pecho', correct: false, feedback: 'Si el pecho no regresa, el corazón no se vuelve a llenar de sangre. 100–120/min y dejar que se expanda.' },
          ],
        },
      },
      {
        id: 'compress',
        label: 'Dar 30 compresiones',
        visible: { st: 'self', key: 'handsPlaced', eq: true },
        requires: [
          SAFE,
          { st: 'self', key: 'rhythmOk', eq: true, why: 'Define primero el ritmo y la profundidad correctos.', err: 'concept' },
          { fn: 'aedClear', err: 'safety' },
        ],
        effects: [{ fx: 'cprCompress' }],
        anim: 'push',
        sfx: 'thud',
        duration: 1.6,
        message: '{state:cprMsg}',
        skill: 'auxilios.rcp',
      },
      {
        id: 'place_aed',
        label: 'Colocar el DEA junto a la persona',
        visible: { all: [{ slotted: 'self', empty: true }, { equipped: 'aed' }] },
        effects: [{ placeEquippedIn: 'self' }],
        anim: 'place',
        sfx: 'place',
        message: 'DEA junto a la cabeza de la persona. Enciéndelo y sigue sus instrucciones de voz.',
        skill: 'auxilios.dea',
      },
      {
        id: 'handover',
        label: 'Entregar a los paramédicos',
        visible: { all: [{ st: 'self', key: 'emsArrived', eq: true }, { st: 'self', key: 'handedOver', eq: false }] },
        anim: 'talk',
        skill: 'auxilios.ayuda',
        choice: {
          kind: 'decision',
          question: 'Llegan los paramédicos. ¿Qué les dices?',
          options: [
            { id: 'report', label: '"Se desplomó, no respondía ni respiraba normal; llevo 2 ciclos de RCP y el DEA dio 1 descarga."', correct: true, feedback: 'Un reporte breve y ordenado ayuda a los paramédicos a decidir rápido. ¡Bien hecho!', effects: [{ set: 'self', key: 'handedOver', value: true }, { emit: 'handed_over' }] },
            { id: 'leave', label: 'Te vas sin decir nada: ya llegaron los expertos', correct: false, feedback: 'Lo que viste es información valiosa: entrégala antes de retirarte.' },
            { id: 'stop', label: 'Detienes las compresiones y desconectas el DEA para que lo traigan ellos', correct: false, feedback: 'No desconectes el DEA ni pares hasta que el equipo te lo indique y tome el relevo.' },
          ],
        },
      },
    ],
  },
  {
    id: 'aed',
    name: 'DEA (desfibrilador externo automático)',
    description: 'Equipo portátil que analiza el ritmo del corazón y, si hace falta, da una descarga. Da instrucciones de voz.',
    tags: ['aed'],
    model: 'aed',
    knowledge: 'dea',
    initial: { on: false, pads: false, analyzed: false, shocks: 0 },
    status: (s) => (s.on ? (s.pads ? (s.analyzed ? 'Descarga recomendada · cargado' : 'Parches colocados') : 'Encendido: "Coloque los parches"') : 'Apagado'),
    actions: [
      pickable({ label: 'Tomar el DEA', visible: { loc: 'self', t: ['world', 'in'] } }),
      {
        id: 'power',
        label: 'Encender el DEA',
        visible: { all: [{ loc: 'self', t: 'slot' }, { st: 'self', key: 'on', eq: false }] },
        effects: [{ set: 'self', key: 'on', value: true }],
        anim: 'use',
        sfx: 'beep',
        message: 'DEA: "Descubra el pecho del paciente. Coloque los parches como se muestra en el dibujo."',
        skill: 'auxilios.dea',
      },
      {
        id: 'pads',
        label: 'Colocar los parches',
        visible: { all: [{ loc: 'self', t: 'slot' }, { st: 'self', key: 'on', eq: true }, { st: 'self', key: 'pads', eq: false }] },
        anim: 'use',
        skill: 'auxilios.dea',
        choice: {
          kind: 'identify',
          question: '¿Dónde van los parches del DEA (adulto)?',
          options: [
            { id: 'ok', label: 'Uno bajo la clavícula derecha; el otro en el costado izquierdo, bajo la axila', correct: true, feedback: 'Correcto: la corriente atraviesa el corazón en diagonal. Piel seca y sin parches de medicamento.', effects: [{ set: 'self', key: 'pads', value: true }] },
            { id: 'both_left', label: 'Ambos juntos sobre el corazón', correct: false, feedback: 'Juntos, la corriente no atraviesa el corazón. Sigue el dibujo de los parches: diagonal.' },
            { id: 'belly', label: 'Uno en el pecho y otro en el abdomen', correct: false, feedback: 'No: posición antero-lateral, bajo la clavícula derecha y costado izquierdo.' },
          ],
        },
      },
      {
        id: 'analyze',
        label: 'Dejar que el DEA analice (nadie toca)',
        visible: { all: [{ loc: 'self', t: 'slot' }, { st: 'self', key: 'pads', eq: true }, { st: 'self', key: 'analyzed', eq: false }] },
        effects: [{ set: 'self', key: 'analyzed', value: true }],
        anim: 'inspect',
        sfx: 'beep',
        duration: 1.2,
        message: 'DEA: "Analizando el ritmo cardiaco. No toque al paciente… Descarga recomendada. Cargando."',
        skill: 'auxilios.dea',
      },
      {
        id: 'shock',
        label: 'Presionar el botón de descarga',
        visible: { all: [{ loc: 'self', t: 'slot' }, { st: 'self', key: 'analyzed', eq: true }] },
        anim: 'push',
        skill: 'auxilios.dea',
        choice: {
          kind: 'decision',
          question: 'El DEA está cargado. Antes de presionar, ¿qué haces?',
          options: [
            { id: 'clear', label: 'Gritar "¡Todos fuera!" y comprobar que nadie toca a la persona', correct: true, feedback: 'Correcto. Descarga administrada. DEA: "Reanude la RCP de inmediato."', effects: [{ fx: 'aedShock' }] },
            { id: 'hold', label: 'Mantener una mano en el pecho para no perder la posición', correct: false, feedback: '¡Peligro! La descarga te atravesaría a ti también. Nadie debe tocar a la persona.' },
            { id: 'wait', label: 'Esperar a que lleguen los paramédicos para no arriesgarte', correct: false, feedback: 'Cada minuto sin descarga baja la probabilidad de sobrevivir. El DEA solo descarga si es necesario: síguelo.' },
          ],
        },
      },
    ],
  },
  {
    id: 'aed_cabinet',
    name: 'Gabinete del DEA',
    description: 'Gabinete de pared con el DEA. Al abrirse suena una alarma para avisar que alguien lo está usando.',
    tags: ['container'],
    model: 'aed_cabinet',
    knowledge: 'dea',
    accepts: ['aed'],
    initial: { open: false },
    actions: [...openable({ open: 'Abrir el gabinete del DEA', close: 'Cerrar el gabinete', sfx: 'warning' })],
  },
  {
    id: 'extension_cord',
    name: 'Extensión eléctrica pelada',
    description: 'Extensión con el aislante dañado, conectada a un contacto, tirada junto a la persona.',
    tags: ['cord'],
    model: 'extension_cord',
    knowledge: 'escena_segura',
    initial: { live: true },
    status: (s) => (s.live ? '⚡ Conectada: peligro' : 'Desconectada'),
    actions: [
      {
        id: 'unplug',
        label: 'Desconectar la extensión del contacto (desde la clavija)',
        visible: { st: 'self', key: 'live', eq: true },
        effects: [{ set: 'self', key: 'live', value: false }, { emit: 'scene_safe' }],
        anim: 'pickup',
        sfx: 'click',
        message: 'Desconectaste la extensión jalando de la clavija, lejos de la persona. Escena segura.',
        skill: 'auxilios.escena',
      },
    ],
  },
];

export function registerFirstAid(reg: Registry): void {
  for (const a of firstAidArchetypes) reg.arch(a);

  /** No se comprime mientras el DEA analiza o está cargado. */
  reg.cond('aedClear', (w, m) => {
    const aed = m.state.occupant ? w.get(String(m.state.occupant)) : undefined;
    if (aed?.state.analyzed) return { ok: false, why: 'El DEA está analizando/cargado: nadie toca a la persona. Sigue su indicación de voz.' };
    return { ok: true };
  });

  reg.effect('cprCompress', (w, m) => {
    w.setState(m, 'compressions', Number(m.state.compressions) + 30);
    w.setState(m, 'cycles', Number(m.state.cycles) + 1);
    const aed = m.state.occupant ? w.get(String(m.state.occupant)) : undefined;
    const shocked = Number(aed?.state.shocks ?? 0) > 0;
    if (shocked) w.setState(m, 'postShockCycles', Number(m.state.postShockCycles) + 1);
    let msg = `30 compresiones a ~110 por minuto y 5–6 cm, dejando que el pecho regrese (total ${m.state.compressions}). Si no tienes entrenamiento, la RCP solo con las manos es válida.`;
    if (shocked && Number(m.state.postShockCycles) >= 1 && !m.state.emsArrived) {
      w.setState(m, 'emsArrived', true);
      msg += ' Se escucha la sirena: ¡llegan los paramédicos!';
      w.emit({ type: 'ems_arrived', obj: m.id });
    } else if (!aed && m.state.helpCalled) msg += ' Sigue hasta que llegue el DEA.';
    w.setState(m, 'cprMsg', msg);
  });

  reg.effect('aedShock', (w, aed) => {
    w.setState(aed, 'shocks', Number(aed.state.shocks) + 1);
    w.setState(aed, 'analyzed', false);
    w.emit({ type: 'aed_shock', obj: aed.id });
  });
}
