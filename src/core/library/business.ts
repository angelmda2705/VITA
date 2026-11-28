/**
 * Centro de Negocios: cotizar un servicio, negociar con honestidad y registrar la venta.
 * Caso: cambio de balatas y rectificado de discos en el Taller VITA (cifras ficticias).
 *   Costo = refacciones $640 + mano de obra 2.5 h × $180 = $450 + insumos $85 = $1,175
 *   Precio con 20 % de margen = $1,410 · Contraoferta del cliente = $1,200
 *   Acuerdo justo = $1,350 con garantía · Utilidad = $175
 */
import type { Archetype } from '../sim/types';
import type { Registry } from '../sim/World';
import { examine } from './components';

export const BIZ = { parts: 640, labor: 450, supplies: 85, cost: 1175, price: 1410, counter: 1200, deal: 1350, profit: 175 };

const D = (key: string, eq: boolean = true) => ({ st: '$client', key, eq });

export const businessArchetypes: Archetype[] = [
  {
    id: 'biz_client',
    name: 'Cliente',
    description: 'Clienta que trae su auto al taller.',
    tags: ['client', 'npc'],
    model: 'npc',
    knowledge: 'atencion_cliente',
    initial: { interviewed: false, reportRead: false, costKnown: false, priced: false, honest: false, quoted: false, negotiated: false, signed: false, recorded: false, price: 0, deal: 0 },
    status: (s) => (s.signed ? `Orden firmada por $${s.deal}` : s.quoted ? `Cotización entregada: $${s.price}` : 'Esperando atención'),
    actions: [
      {
        id: 'interview',
        label: 'Atender a la clienta',
        visible: { st: 'self', key: 'interviewed', eq: false },
        anim: 'talk',
        skill: 'negocios.servicio',
        choice: {
          kind: 'decision',
          question: 'La Sra. Gloria dice: "Mi carro hace un ruido al frenar." ¿Qué le preguntas primero?',
          options: [
            { id: 'open', label: '"¿Desde cuándo lo escucha, cuándo pasa y cómo se siente el pedal?"', correct: true, feedback: 'Preguntas abiertas: entiendes el problema antes de vender. Ella explica: rechina desde hace un mes y vibra al frenar.', effects: [{ set: 'self', key: 'interviewed', value: true }] },
            { id: 'sell', label: '"Le cambiamos todo el sistema de frenos, ¿le parece?"', correct: false, feedback: 'Ofrecer antes de diagnosticar genera desconfianza y puede cobrar cosas innecesarias.' },
            { id: 'price', label: '"Eso le sale en $3,000, más o menos."', correct: false, feedback: 'Dar un precio sin diagnóstico es adivinar: luego tendrás que subirlo o perder dinero.' },
          ],
        },
      },
      {
        id: 'explain',
        label: 'Explicar el diagnóstico',
        visible: { all: [{ st: 'self', key: 'reportRead', eq: true }, { st: 'self', key: 'honest', eq: false }] },
        anim: 'talk',
        skill: 'negocios.servicio',
        choice: {
          kind: 'decision',
          question: 'La clienta pregunta: "¿De verdad necesito eso? Mi cuñado dice que me quieren ver la cara."',
          options: [
            { id: 'evidence', label: 'Mostrarle la foto de las balatas a 2 mm y explicar el riesgo sin exagerar', correct: true, feedback: 'La evidencia y la claridad construyen confianza: es la base de un cliente que regresa.', effects: [{ set: 'self', key: 'honest', value: true }] },
            { id: 'scare', label: '"Si no lo cambia hoy, mañana se queda sin frenos."', correct: false, feedback: 'Exagerar para presionar es manipulación. Además, si no pasa, pierdes credibilidad.' },
            { id: 'upsell', label: '"Sí, y de paso cambie amortiguadores y llantas."', correct: false, feedback: 'Vender lo que el diagnóstico no justifica es deshonesto. Recomienda solo lo necesario y avisa de lo que conviene vigilar.' },
          ],
        },
      },
      {
        id: 'present',
        label: 'Entregar la cotización',
        visible: { all: [{ st: 'self', key: 'priced', eq: true }, { st: 'self', key: 'quoted', eq: false }] },
        requires: [{ st: 'self', key: 'honest', eq: true, why: 'Antes de entregar el precio, explica el diagnóstico y resuelve sus dudas.', err: 'order' }],
        effects: [{ set: 'self', key: 'quoted', value: true }],
        anim: 'talk',
        sfx: 'paper',
        message: 'Cotización por escrito: refacciones $640, mano de obra $450, insumos $85, total $1,410, vigencia 7 días. La clienta responde: "Le ofrezco $1,200."',
        skill: 'negocios.servicio',
      },
      {
        id: 'negotiate',
        label: 'Responder a la contraoferta ($1,200)',
        visible: { all: [{ st: 'self', key: 'quoted', eq: true }, { st: 'self', key: 'negotiated', eq: false }] },
        anim: 'talk',
        skill: 'negocios.negociacion',
        choice: {
          kind: 'decision',
          question: 'Tu costo es $1,175. Ella ofrece $1,200. ¿Qué haces?',
          options: [
            { id: 'fair', label: 'Mostrar el desglose y ofrecer $1,350 con 3 meses de garantía en mano de obra', correct: true, feedback: 'Concedes algo de valor (garantía) sin regalar tu margen: acuerdo ganar-ganar. Ella acepta.', effects: [{ set: 'self', key: 'negotiated', value: true }, { set: 'self', key: 'deal', value: 1350 }] },
            { id: 'accept', label: 'Aceptar $1,200 para no perderla', correct: false, feedback: 'Ganarías $25 por 2.5 horas de trabajo: cualquier imprevisto te hace perder dinero.' },
            { id: 'cheap', label: 'Aceptar $1,200 y poner balatas más baratas sin decirle', correct: false, feedback: 'Cambiar la calidad sin avisar es engaño, y en frenos es un riesgo de seguridad.' },
            { id: 'refuse', label: '"O paga $1,410 o se va."', correct: false, feedback: 'Sin espacio para negociar pierdes a la clienta. Explica el valor y busca algo que puedas conceder.' },
          ],
        },
      },
    ],
  },
  {
    id: 'biz_doc',
    name: 'Documento',
    description: 'Documento del caso.',
    tags: ['doc'],
    model: 'biz_doc',
    knowledge: 'costos',
    initial: { examined: false },
    actions: [
      {
        id: 'read',
        label: 'Leer el reporte del mecánico',
        visible: { st: 'self', key: 'examined', eq: false },
        requires: [{ ...D('interviewed'), why: 'Primero atiende a la clienta y entiende el problema.', err: 'order' }],
        effects: [{ set: 'self', key: 'examined', value: true }, { set: '$client', key: 'reportRead', value: true }],
        anim: 'inspect',
        sfx: 'paper',
        message:
          'Reporte de Don Beto: balatas delanteras a 2 mm (mínimo 3 mm) y discos con vibración → cambio de balatas y rectificado. Refacciones: $640. Mano de obra: 2.5 h × $180/h. Insumos (limpiador, grasa, líquido de frenos): $85. Discos rectificables.',
        skill: 'negocios.costos',
      },
    ],
  },
  {
    id: 'biz_desk',
    name: 'Escritorio de cotización',
    description: 'Escritorio con calculadora, formatos de cotización y libro de ingresos.',
    tags: ['desk'],
    model: 'biz_desk',
    knowledge: 'costos',
    reach: 2,
    initial: {},
    actions: [
      {
        id: 'cost',
        label: 'Calcular el costo del trabajo',
        visible: D('costKnown', false),
        requires: [{ ...D('reportRead'), why: 'Lee primero el reporte del mecánico: ahí están las cifras.', err: 'order' }],
        anim: 'inspect',
        skill: 'negocios.costos',
        choice: {
          kind: 'concept',
          question: 'Con el reporte: ¿cuánto te cuesta a ti hacer el trabajo?',
          options: [
            { id: 'ok', label: '$1,175 (640 + 2.5 × 180 + 85)', correct: true, feedback: 'Correcto: refacciones + mano de obra + insumos. Ese es tu piso: abajo de ahí pierdes.', effects: [{ set: '$client', key: 'costKnown', value: true }] },
            { id: 'noSupplies', label: '$1,090 (640 + 450)', correct: false, feedback: 'Olvidaste los insumos ($85). Los costos "chiquitos" que se olvidan se comen la utilidad.' },
            { id: 'parts', label: '$640 (solo refacciones)', correct: false, feedback: 'Tu tiempo también cuesta: 2.5 h × $180 = $450.' },
          ],
        },
      },
      {
        id: 'price',
        label: 'Fijar el precio (margen del 20 %)',
        visible: { all: [D('costKnown'), D('priced', false)] },
        anim: 'inspect',
        skill: 'negocios.costos',
        choice: {
          kind: 'concept',
          question: 'El taller usa un margen del 20 % sobre el costo. ¿Qué precio cotizas?',
          options: [
            { id: 'ok', label: '$1,410 (1,175 × 1.20)', correct: true, feedback: 'Correcto. El margen paga renta, herramienta, imprevistos y la ganancia del negocio.', effects: [{ set: '$client', key: 'priced', value: true }, { set: '$client', key: 'price', value: 1410 }] },
            { id: 'add20', label: '$1,195 (1,175 + 20)', correct: false, feedback: '20 % no son $20: es 0.20 × 1,175 = $235.' },
            { id: 'cost', label: '$1,175 (al costo, para ser competitivo)', correct: false, feedback: 'Al costo no ganas nada y cualquier imprevisto te hace perder.' },
          ],
        },
      },
      {
        id: 'order',
        label: 'Elaborar y firmar la orden de trabajo',
        visible: { all: [D('negotiated'), D('signed', false)] },
        effects: [{ set: '$client', key: 'signed', value: true }],
        anim: 'use',
        sfx: 'paper',
        message: 'Orden de trabajo firmada: servicio, precio acordado ($1,350), garantía de 3 meses en mano de obra y fecha de entrega. Todo por escrito evita malentendidos.',
        skill: 'negocios.servicio',
      },
      {
        id: 'ledger',
        label: 'Registrar la venta en el libro de ingresos',
        visible: { all: [D('signed'), D('recorded', false)] },
        anim: 'use',
        skill: 'negocios.costos',
        choice: {
          kind: 'concept',
          question: 'Venta: $1,350. Costo: $1,175. ¿Qué utilidad registras?',
          options: [
            { id: 'ok', label: '$175', correct: true, feedback: 'Correcto: utilidad = ingreso − costo. Margen real ≈ 13 %. Registrar cada venta te dice si tu negocio realmente gana.', effects: [{ set: '$client', key: 'recorded', value: true }, { emit: 'sale_recorded' }] },
            { id: 'rev', label: '$1,350', correct: false, feedback: 'Eso es el ingreso, no la utilidad: no todo lo que entra es ganancia.' },
            { id: 'plan', label: '$235', correct: false, feedback: 'Esa era la utilidad del precio original ($1,410). Con el acuerdo final es $1,350 − $1,175.' },
          ],
        },
      },
    ],
  },
  {
    id: 'biz_board',
    name: 'Pizarrón de finanzas',
    description: 'Pizarrón con conceptos básicos de costos y precios.',
    tags: ['board'],
    model: 'flow_board',
    knowledge: 'costos',
    initial: { examined: false },
    actions: [
      examine({
        label: 'Leer el pizarrón',
        message: 'Precio = Costo + Margen. Costo = materiales + mano de obra + insumos. Utilidad = Ingreso − Costo. Punto de equilibrio: cuando lo que vendes cubre todos tus costos fijos y variables.',
        skill: 'negocios.costos',
      }),
    ],
  },
];

export function registerBusiness(reg: Registry): void {
  for (const a of businessArchetypes) reg.arch(a);
}
