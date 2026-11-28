/**
 * Fábrica VITA: control de calidad, hoja de verificación, Pareto y mejora continua (PDCA).
 * La línea es por turnos: cada botella espera en la estación hasta que el inspector decide.
 */
import type { ActionDef, Archetype } from '../sim/types';
import type { Registry } from '../sim/World';
import { examine } from './components';

export const DEFECT_LABEL: Record<string, string> = {
  ok: 'sin defecto',
  fill: 'nivel de llenado bajo',
  cap: 'tapa faltante',
  label: 'etiqueta chueca',
};

/** Defectos de cada ronda (12 botellas): datos fijos para que el análisis sea reproducible. */
export const ROUND1 = ['ok', 'fill', 'ok', 'cap', 'fill', 'label', 'ok', 'fill', 'cap', 'ok', 'fill', 'ok'];
export const ROUND2 = ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'label', 'ok', 'ok', 'ok', 'ok', 'ok'];

const decide = (v: string, label: string): ActionDef => ({
  id: 'qc_' + v,
  label,
  visible: { fn: 'atStation' },
  requires: [{ fn: 'qcCorrect', args: { v }, err: 'identification' }],
  effects: [{ fx: 'qcDecide', args: { v } }],
  anim: v === 'ok' ? 'inspect' : 'pickup',
  sfx: v === 'ok' ? 'beep' : 'place',
  duration: 0.5,
  message: v === 'ok' ? 'Aprobada: sigue a empaque.' : 'Rechazada y separada en la tarima roja.',
  skill: 'fabrica.calidad',
});

export const factoryArchetypes: Archetype[] = [
  {
    id: 'bottle',
    name: 'Botella',
    description: 'Botella de agua purificada de 600 ml.',
    tags: ['bottle'],
    model: 'bottle',
    knowledge: 'control_calidad',
    reach: 2.2,
    initial: { decided: false, verdict: '' },
    actions: [
      decide('ok', 'Aprobar (sin defecto)'),
      decide('fill', 'Rechazar: nivel de llenado bajo'),
      decide('cap', 'Rechazar: tapa faltante'),
      decide('label', 'Rechazar: etiqueta chueca'),
    ],
  },
  {
    id: 'bottling_line',
    name: 'Línea de embotellado',
    description: 'Banda transportadora con llenadora, taponadora y etiquetadora.',
    tags: ['line'],
    model: 'conveyor',
    knowledge: 'control_calidad',
    reach: 3,
    initial: { running: false, round: 1, cursor: 0, ok: 0, fill: 0, cap: 0, label: 0, done1: false, done2: false, pareto: false, improved: false, verified: false, defects1: 0, defects2: 0 },
    status: (s) =>
      `Ronda ${s.round} · botella ${Math.min(12, Number(s.cursor) + 1)}/12 · ${s.running ? 'en marcha' : 'detenida'} · Hoja: OK ${s.ok} · llenado ${s.fill} · tapa ${s.cap} · etiqueta ${s.label}`,
    actions: [
      {
        id: 'start',
        label: 'Arrancar la línea',
        visible: { all: [{ st: 'self', key: 'running', eq: false }, { st: 'self', key: 'done1', eq: false }] },
        effects: [{ set: 'self', key: 'running', value: true }],
        anim: 'push',
        sfx: 'ignite',
        message: 'La línea arranca. Inspecciona cada botella que llega a la estación.',
        skill: 'fabrica.calidad',
      },
      {
        id: 'estop',
        label: 'Paro de emergencia',
        visible: { st: 'self', key: 'running', eq: true },
        effects: [{ set: 'self', key: 'running', value: false }],
        anim: 'push',
        sfx: 'warning',
        message: 'Línea detenida con el paro de emergencia. Reanuda cuando sea seguro.',
        skill: 'fabrica.calidad',
      },
      {
        id: 'resume',
        label: 'Reanudar la línea',
        visible: { all: [{ st: 'self', key: 'running', eq: false }, { st: 'self', key: 'cursor', gt: 0 }, { not: { any: [{ all: [{ st: 'self', key: 'round', eq: 1 }, { st: 'self', key: 'done1', eq: true }] }, { st: 'self', key: 'done2', eq: true }] } }] },
        effects: [{ set: 'self', key: 'running', value: true }],
        anim: 'push',
        sfx: 'ignite',
        message: 'Línea en marcha.',
      },
      {
        id: 'pareto',
        label: 'Analizar la hoja de verificación (Pareto)',
        visible: { all: [{ st: 'self', key: 'done1', eq: true }, { st: 'self', key: 'pareto', eq: false }] },
        anim: 'inspect',
        skill: 'fabrica.datos',
        choice: {
          kind: 'concept',
          question: 'Ordena los defectos de mayor a menor frecuencia (diagrama de Pareto). ¿Cuál atacas primero?',
          options: [
            { id: 'fill', label: 'Nivel de llenado bajo (4 de 12)', correct: true, feedback: 'Correcto: es el defecto más frecuente. Atacar la causa principal da el mayor beneficio.', effects: [{ set: 'self', key: 'pareto', value: true }] },
            { id: 'cap', label: 'Tapa faltante (2 de 12)', correct: false, feedback: 'Es el segundo. Pareto dice: empieza por el que más se repite.' },
            { id: 'label', label: 'Etiqueta chueca (1 de 12)', correct: false, feedback: 'Es el menos frecuente: corregirlo primero tendría poco impacto.' },
          ],
        },
      },
      {
        id: 'root_cause',
        label: 'Proponer una acción correctiva',
        visible: { all: [{ st: 'self', key: 'pareto', eq: true }, { st: 'self', key: 'improved', eq: false }] },
        anim: 'inspect',
        skill: 'fabrica.mejora',
        choice: {
          kind: 'concept',
          question: 'Con los 5 porqués llegas a que la boquilla de llenado se obstruye con sarro. ¿Qué acción atacas?',
          options: [
            { id: 'nozzle', label: 'Limpiar y calibrar la boquilla, y agregarla al mantenimiento semanal', correct: true, feedback: 'Exacto: atacas la causa raíz y la estandarizas para que no vuelva (Planear → Hacer).', effects: [{ set: 'self', key: 'improved', value: true }] },
            { id: 'speed', label: 'Acelerar la línea para compensar las botellas rechazadas', correct: false, feedback: 'Eso produce más defectos, no menos: no ataca la causa.' },
            { id: 'inspect', label: 'Poner más inspectores al final de la línea', correct: false, feedback: 'Inspeccionar más detecta, pero no evita el defecto. La calidad se construye en el proceso.' },
          ],
        },
      },
      {
        id: 'restart',
        label: 'Probar la mejora (ronda 2)',
        visible: { all: [{ st: 'self', key: 'improved', eq: true }, { st: 'self', key: 'round', eq: 1 }] },
        effects: [{ fx: 'qcRound2' }],
        anim: 'push',
        sfx: 'ignite',
        message: 'Boquilla limpia y calibrada. La línea arranca de nuevo: inspecciona otra vez (Verificar).',
        skill: 'fabrica.mejora',
      },
      {
        id: 'verify',
        label: 'Comparar antes y después',
        visible: { all: [{ st: 'self', key: 'done2', eq: true }, { st: 'self', key: 'verified', eq: false }] },
        anim: 'inspect',
        skill: 'fabrica.mejora',
        choice: {
          kind: 'concept',
          question: 'Antes: 7 defectos de 12 botellas. Después: 1 de 12. ¿Qué concluyes?',
          options: [
            { id: 'yes', label: 'La mejora funcionó (de 58 % a 8 %): se estandariza y se busca la siguiente causa (Actuar)', correct: true, feedback: '¡Eso es el ciclo PDCA! Planear, Hacer, Verificar y Actuar.', effects: [{ set: 'self', key: 'verified', value: true }] },
            { id: 'luck', label: 'Fue suerte; no hay que hacer nada', correct: false, feedback: 'Los datos muestran una caída clara ligada al cambio: hay que estandarizarlo.' },
            { id: 'done', label: 'Ya no hay que medir nunca más', correct: false, feedback: 'La mejora continua no termina: se sigue midiendo.' },
          ],
        },
      },
    ],
  },
  {
    id: 'ppe_station',
    name: 'Estación de equipo de protección',
    description: 'Lentes de seguridad, tapones auditivos y cofias.',
    tags: ['ppe'],
    model: 'ppe_station',
    knowledge: 'epp',
    initial: {},
    actions: [
      {
        id: 'wear',
        label: 'Ponerse lentes, tapones y cofia',
        visible: { st: 'player', key: 'ppe', ne: true },
        effects: [{ set: 'player', key: 'ppe', value: true }],
        anim: 'use',
        message: 'Equipo de protección puesto: protege tus ojos, oídos y el producto.',
        skill: 'fabrica.calidad',
      },
    ],
  },
  {
    id: 'flow_board',
    name: 'Diagrama de flujo del proceso',
    description: 'Pizarrón con el proceso de embotellado.',
    tags: ['board'],
    model: 'flow_board',
    knowledge: 'mejora_continua',
    initial: { examined: false },
    actions: [
      examine({
        label: 'Leer el diagrama de flujo',
        message: 'Proceso: lavado de botella → llenado → taponado → etiquetado → INSPECCIÓN → empaque → almacén. Inventario en almacén: 340 cajas; punto de reorden de tapas: 2 000 piezas.',
        skill: 'fabrica.datos',
      }),
    ],
  },
];

export function registerFactory(reg: Registry): void {
  for (const a of factoryArchetypes) reg.arch(a);

  const actual = (line: { state: Record<string, unknown> }, idx: number) => (Number(line.state.round) === 2 ? ROUND2 : ROUND1)[idx] ?? 'ok';

  reg.cond('atStation', (w, bottle) => {
    const line = w.get(bottle.params.line);
    if (!line || !line.state.running || bottle.state.decided) return { ok: false };
    return Number(line.state.cursor) === Number(bottle.params.idx) ? { ok: true } : { ok: false };
  });

  reg.cond('qcCorrect', (w, bottle, args) => {
    const line = w.get(bottle.params.line)!;
    const real = actual(line, Number(bottle.params.idx));
    if (real === String(args.v)) return { ok: true };
    return {
      ok: false,
      why: `Observa de nuevo: esta botella tiene ${DEFECT_LABEL[real]}. ${real === 'ok' ? 'Rechazar producto bueno es desperdicio.' : 'Dejar pasar un defecto llega al cliente.'}`,
    };
  });

  reg.effect('qcDecide', (w, bottle, args) => {
    const line = w.get(bottle.params.line)!;
    const v = String(args.v);
    w.setState(bottle, 'decided', true);
    w.setState(bottle, 'verdict', v);
    w.setState(line, v, Number(line.state[v]) + 1);
    const next = Number(line.state.cursor) + 1;
    w.setState(line, 'cursor', next);
    if (next >= 12) {
      w.setState(line, 'running', false);
      const defects = Number(line.state.fill) + Number(line.state.cap) + Number(line.state.label);
      if (Number(line.state.round) === 1) {
        w.setState(line, 'done1', true);
        w.setState(line, 'defects1', defects);
      } else {
        w.setState(line, 'done2', true);
        w.setState(line, 'defects2', defects);
      }
      w.emit({ type: 'round_done', obj: line.id });
    }
  });

  reg.effect('qcRound2', (w, line) => {
    for (const k of ['ok', 'fill', 'cap', 'label']) w.setState(line, k, 0);
    w.setState(line, 'round', 2);
    w.setState(line, 'cursor', 0);
    w.setState(line, 'running', true);
    for (const b of w.withTag('bottle')) {
      w.setState(b, 'decided', false);
      w.setState(b, 'verdict', '');
    }
  });
}
