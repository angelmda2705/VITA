/**
 * Actividades de las experiencias adicionales. Cada paso se completa por estado del
 * mundo o por acciones registradas: nunca por la palabra de la IA.
 */
import { DEFECT_LABEL } from '../library/factory';
import { ledCurrent } from '../library/electronics';
import { AUXILIOS_MISSION_IDS, CASA_MISSION_IDS, ELECTRONICA_MISSION_IDS, FABRICA_MISSION_IDS, NEGOCIOS_MISSION_IDS, SUPER_MISSION_IDS } from '../scenes/extra';
import type { Cond } from '../sim/types';
import type { ActivityDef, StepDef } from './types';

const st = (id: string, title: string, instruction: string, why: string, done: StepDef['done'], skill: string, focus: string[], extra: Partial<StepDef> = {}): StepDef => ({
  id,
  title,
  instruction,
  why,
  hints: extra.hints ?? [why, instruction],
  done,
  skill,
  focus,
  ...extra,
});
const is = (obj: string, key: string, v: boolean | number | string = true): StepDef['done'] => ({ cond: { st: obj, key, ...(typeof v === 'number' ? { gte: v } : { eq: v }) } as Cond });
const did = (obj: string, action: string | string[]): StepDef['done'] => ({ did: { obj, action } });

// ─────────────────────────────── CASA ───────────────────────────────
export const leakyFaucet: ActivityDef = {
  id: 'llave_gotea',
  title: 'Reparar una llave que gotea',
  domain: 'hogar',
  scene: 'casa',
  giver: 'npc_tere',
  summary: 'Cambia el empaque gastado de una llave de compresión: corta el agua, libera la presión, desarma, cambia, arma y prueba. Además, reconoce un riesgo eléctrico que NO debes reparar tú.',
  objective: 'Deja la llave del lavabo sin goteo, con el agua restablecida, y asegura el contacto quemado.',
  disclaimer:
    'Procedimiento general para llaves de compresión con empaque. Las llaves de cartucho o monomando se reparan distinto. Si la llave de paso no cierra o está corroída, llama a un plomero. Nunca intentes reparar instalaciones eléctricas sin capacitación: llama a un electricista certificado.',
  difficulty: 1,
  estMinutes: 8,
  resetIds: CASA_MISSION_IDS,
  skills: ['hogar.seguridad', 'hogar.plomeria', 'hogar.herramientas'],
  uses: ['faucet', 'angle_valve', 'toolbox', 'home_tool', 'breaker_panel'],
  steps: [
    st('examine', 'Diagnosticar la fuga', 'Examina la llave del lavabo.', 'Saber por qué gotea te dice qué pieza cambiar.', did('faucet_1', 'examine'), 'hogar.plomeria', ['faucet_1']),
    st('tools', 'Reunir herramienta y refacción', 'Abre la caja y toma el desarmador, la llave perica y el empaque nuevo.', 'Con todo a la mano, el agua está cortada el menor tiempo posible.', { cond: { all: [{ has: 'screwdriver' }, { has: 'adjustable_wrench' }, { has: 'washer' }] } }, 'hogar.herramientas', ['toolbox_1']),
    st('valve', 'Cerrar la llave de paso', 'Cierra la llave de paso bajo el lavabo.', 'Sin cortar el agua, al desarmar saldría a chorro.', did('valve_1', 'close'), 'hogar.seguridad', ['valve_1']),
    st('relieve', 'Liberar la presión', 'Abre la llave del lavabo para que salga el agua que queda.', 'La tubería conserva presión aunque la llave de paso esté cerrada.', is('faucet_1', 'relieved'), 'hogar.seguridad', ['faucet_1'], { after: ['valve'] }),
    st('handle', 'Quitar la manija', 'Con el desarmador en la mano, quita la manija.', 'La manija cubre la tuerca del vástago.', did('faucet_1', 'remove_handle'), 'hogar.herramientas', ['faucet_1'], { after: ['relieve'] }),
    st('nut', 'Sacar el vástago', 'Con la llave perica, afloja la tuerca del vástago.', 'El empaque está en la punta del vástago.', did('faucet_1', 'remove_nut'), 'hogar.herramientas', ['faucet_1'], { after: ['handle'] }),
    st('washer_out', 'Retirar el empaque gastado', 'Quita el empaque viejo.', 'Un empaque endurecido ya no sella contra el asiento.', did('faucet_1', 'remove_washer'), 'hogar.plomeria', ['faucet_1'], { after: ['nut'] }),
    st('washer_in', 'Colocar el empaque nuevo', 'Con el empaque nuevo en la mano, colócalo.', 'Debe ser de la misma medida para sellar.', did('faucet_1', 'install_washer'), 'hogar.plomeria', ['faucet_1'], { after: ['washer_out'] }),
    st('nut_in', 'Apretar el vástago', 'Con la llave perica, aprieta la tuerca: firme, sin exceso.', 'Apretar de más deforma el empaque nuevo.', did('faucet_1', 'install_nut'), 'hogar.herramientas', ['faucet_1'], { after: ['washer_in'] }),
    st('handle_in', 'Colocar la manija', 'Con el desarmador, vuelve a colocar la manija.', 'Para poder operar la llave.', did('faucet_1', 'install_handle'), 'hogar.herramientas', ['faucet_1'], { after: ['nut_in'] }),
    st('reopen', 'Abrir la llave de paso despacio', 'Abre la llave de paso a medias.', 'Abrir de golpe produce golpe de ariete y puede dañar empaques.', did('valve_1', 'half'), 'hogar.plomeria', ['valve_1'], { after: ['handle_in'] }),
    st('test', 'Probar', 'Comprueba que ya no gotea.', 'Una reparación no termina hasta probarla.', is('faucet_1', 'fixed'), 'hogar.plomeria', ['faucet_1'], { after: ['reopen'] }),
    st('full_open', 'Abrir por completo', 'Abre la llave de paso por completo.', 'Deja el servicio de agua como estaba.', did('valve_1', 'open'), 'hogar.plomeria', ['valve_1'], { after: ['test'] }),
    st('tidy', 'Guardar la herramienta', 'Regresa la herramienta a su caja.', 'La herramienta guardada no se pierde ni causa accidentes.', { cond: { fn: 'allHome', args: { tag: 'home_tool' } } }, 'hogar.herramientas', ['toolbox_1'], { after: ['test'] }),
    st('outlet', 'Revisar el contacto quemado', 'Revisa el contacto del pasillo en el tablero.', 'Reconocer lo que NO debes reparar también es una habilidad.', did('panel_1', 'examine'), 'hogar.seguridad', ['panel_1']),
    st('breaker', 'Cortar ese circuito', 'Baja el interruptor de ese circuito y señalízalo.', 'Evita que alguien lo use hasta que llegue el electricista.', did('panel_1', 'cut_circuit'), 'hogar.seguridad', ['panel_1'], { after: ['outlet'] }),
  ],
  guards: [],
  hazards: [
    {
      id: 'spray',
      when: { st: 'faucet_1', key: 'drips', eq: 3 },
      message: '¡Sale agua a chorro! El vástago está fuera y la llave de paso abierta. Ciérrala de inmediato.',
      type: 'safety',
    },
  ],
  quiz: [
    { q: '¿Por qué se abre la llave del lavabo después de cerrar la llave de paso?', options: ['Para comprobar que hay agua', 'Para liberar la presión que queda en la tubería', 'Para lavar la herramienta'], answer: 1, explain: 'Sin liberar la presión, el agua atrapada sale al desarmar.', skill: 'hogar.seguridad' },
    { q: '¿Por qué goteaba la llave aun cerrada?', options: ['El empaque estaba gastado y no sellaba', 'La manija estaba floja', 'Había demasiada presión'], answer: 0, explain: 'El empaque de hule se endurece y agrieta con el uso.', skill: 'hogar.plomeria' },
    { q: 'Encuentras un contacto con marcas de quemadura. ¿Qué haces?', options: ['Lo desarmo con las pinzas', 'Le pongo cinta de aislar', 'Bajo su interruptor, lo señalizo y llamo a un electricista'], answer: 2, explain: 'Un contacto quemado indica un problema que puede causar incendio o electrocución.', skill: 'hogar.seguridad' },
  ],
  commonErrors: [
    { title: 'Desarmar sin cerrar la llave de paso', explain: 'El agua sale a presión e inunda.' },
    { title: 'Apretar de más', explain: 'Deforma el empaque nuevo y vuelve a gotear pronto.' },
    { title: 'Reparar electricidad sin capacitación', explain: 'Riesgo de electrocución e incendio.' },
  ],
  outcome: (w) => {
    const f = w.get('faucet_1');
    if (!f?.state.fixed) return null;
    const details: string[] = [];
    let q = 100;
    if (f.state.sprayed) {
      q -= 35;
      details.push('Hubo un chorro de agua por desarmar con presión: en casa, eso inunda el baño.');
    }
    if (w.get('panel_1')?.state.circuitOff !== true) {
      q -= 15;
      details.push('El contacto quemado quedó energizado.');
    }
    if (!details.length) details.push('Reparación limpia: sin fugas, sin inundaciones y con el riesgo eléctrico asegurado.');
    return { label: q >= 85 ? 'Reparación impecable' : 'Reparación con incidentes', quality: q, details };
  },
};

// ─────────────────────────────── SÚPER ───────────────────────────────
const cart = (cat: string, qty = 1): Cond => ({ fn: 'cartHas', args: { cart: 'cart_1', cat, qty } });

export const groceryRun: ActivityDef = {
  id: 'compra_super',
  title: 'Hacer el mandado con presupuesto',
  domain: 'compras',
  scene: 'super',
  giver: 'npc_lalo',
  summary: 'Compra los ingredientes de unos huevos a la mexicana para 4 personas con $150: lee la lista, compara precios unitarios, elige producto en buen estado y no te salgas del presupuesto.',
  objective: 'Paga una canasta completa, de buena calidad y dentro del presupuesto.',
  disclaimer: 'Precios ficticios para practicar. Los precios reales cambian por tienda, región y temporada.',
  difficulty: 1,
  estMinutes: 6,
  resetIds: SUPER_MISSION_IDS,
  skills: ['compras.planeacion', 'compras.presupuesto', 'compras.comparacion', 'compras.seleccion'],
  uses: ['product', 'cart', 'shopping_list', 'register', 'shelf'],
  steps: [
    st('list', 'Leer la lista', 'Lee la lista del mandado (junto a los carritos).', 'Comprar sin lista lleva a olvidar cosas y gastar en lo que no necesitas.', did('list_1', 'examine'), 'compras.planeacion', ['list_1']),
    st('compare', 'Comparar precios', 'Lee la etiqueta de precio de al menos dos productos.', 'El precio unitario dice qué opción rinde más tu dinero.', { did: { arch: 'product', action: 'examine', count: 2 } }, 'compras.comparacion', ['shelf_eggs']),
    st('eggs', 'Huevo suficiente', 'Pon en el carrito al menos 8 huevos.', 'Para 4 personas se necesitan 2 huevos por persona.', { cond: cart('egg', 8) }, 'compras.planeacion', ['shelf_eggs'], { after: ['list'] }),
    st('veg', 'Verduras', 'Agrega jitomate, cebolla y chile serrano.', 'Revisa que estén firmes y sin golpes.', { cond: { all: [cart('tomato'), cart('onion'), cart('chile')] } }, 'compras.seleccion', ['shelf_veg'], { after: ['list'] }),
    st('oil', 'Aceite', 'Agrega aceite.', 'Es parte de la lista.', { cond: cart('oil') }, 'compras.planeacion', ['shelf_dry'], { after: ['list'] }),
    st('check', 'Revisar el carrito', 'Revisa el total del carrito antes de pasar a caja.', 'Revisar antes de pagar evita sorpresas.', did('cart_1', 'examine'), 'compras.presupuesto', ['cart_1'], { optional: true }),
    st('pay', 'Pagar', 'Paga en la caja.', 'Sin exceder los $150.', is('register_1', 'paid'), 'compras.presupuesto', ['register_1'], { after: ['eggs', 'veg', 'oil'] }),
  ],
  guards: [],
  quiz: [
    { q: 'Huevo: 6 por $33 o 12 por $54. ¿Cuál tiene mejor precio por pieza?', options: ['6 por $33 ($5.50 c/u)', '12 por $54 ($4.50 c/u)', 'Cuestan igual'], answer: 1, explain: 'Precio unitario = precio ÷ cantidad: 54 ÷ 12 = $4.50.', skill: 'compras.comparacion' },
    { q: 'El paquete de 30 huevos es aún más barato por pieza. ¿Por qué no era la mejor opción hoy?', options: ['Porque rebasa el presupuesto y no necesitas tantos', 'Porque los huevos de 30 son de menor calidad', 'Sí era la mejor opción'], answer: 0, explain: 'Lo barato por unidad no conviene si no te alcanza o se desperdicia.', skill: 'compras.presupuesto' },
    { q: '¿Por qué evitar el jitomate magullado aunque esté en oferta?', options: ['Porque pesa menos', 'Porque se echa a perder pronto y se desperdicia', 'Porque es de otra variedad'], answer: 1, explain: 'Producto dañado = desperdicio y riesgo de moho.', skill: 'compras.seleccion' },
  ],
  commonErrors: [
    { title: 'No leer la lista', explain: 'Se olvidan ingredientes y se compran extras.' },
    { title: 'Comparar solo el precio total', explain: 'El precio unitario es lo que dice qué rinde más.' },
    { title: 'Comprar lo más barato sin revisar calidad', explain: 'Lo magullado se desperdicia.' },
  ],
  outcome: (w) => {
    const r = w.get('register_1');
    if (!r?.state.paid) return null;
    return { label: String(r.state.verdict), quality: Number(r.state.quality), details: String(r.state.notes ?? '').split(' | ').filter(Boolean) };
  },
};

// ─────────────────────────────── FÁBRICA ───────────────────────────────
export const qualityControl: ActivityDef = {
  id: 'control_calidad',
  title: 'Control de calidad y mejora continua',
  domain: 'fabrica',
  scene: 'fabrica',
  giver: 'npc_ruben',
  summary: 'Inspecciona botellas en la línea, registra defectos en la hoja de verificación, analiza con Pareto, propone una acción correctiva y comprueba la mejora (ciclo PDCA).',
  objective: 'Reduce los defectos de la línea de embotellado atacando la causa raíz y demuéstralo con datos.',
  disclaimer: 'Proceso industrial simplificado con datos ficticios. Una planta real tiene procedimientos, normas y personal de seguridad específicos.',
  difficulty: 2,
  estMinutes: 10,
  resetIds: FABRICA_MISSION_IDS,
  playerSetup: { ppe: false },
  skills: ['fabrica.calidad', 'fabrica.datos', 'fabrica.mejora'],
  uses: ['bottling_line', 'bottle', 'ppe_station', 'flow_board'],
  steps: [
    st('ppe', 'Equipo de protección', 'Ponte lentes, tapones y cofia en la estación de EPP.', 'Protege ojos, oídos y evita contaminar el producto.', is('player', 'ppe'), 'fabrica.calidad', ['ppe_1']),
    st('flow', 'Conocer el proceso', 'Lee el diagrama de flujo del proceso.', 'Para mejorar un proceso, primero hay que entenderlo.', did('flow_1', 'examine'), 'fabrica.datos', ['flow_1']),
    st('start', 'Arrancar la línea', 'Arranca la línea de embotellado.', 'Comienza la ronda de inspección.', did('line_1', 'start'), 'fabrica.calidad', ['line_1'], { after: ['ppe'] }),
    st('round1', 'Inspeccionar 12 botellas', 'Aprueba o rechaza cada botella según su defecto.', 'La hoja de verificación registra cuántos defectos hay de cada tipo.', is('line_1', 'done1'), 'fabrica.calidad', ['line_1'], {
      hints: ['Observa cada botella: nivel, tapa y etiqueta.', 'Fíjate en el nivel del agua, si tiene tapa y si la etiqueta está derecha.', 'Si todo está bien, apruébala; si no, recházala indicando el defecto.'],
    }),
    st('pareto', 'Analizar con Pareto', 'Analiza la hoja de verificación.', 'Atacar primero el defecto más frecuente da el mayor beneficio.', is('line_1', 'pareto'), 'fabrica.datos', ['line_1'], { after: ['round1'] }),
    st('cause', 'Acción correctiva', 'Propón una acción contra la causa raíz.', 'Corregir la causa evita que el defecto se repita.', is('line_1', 'improved'), 'fabrica.mejora', ['line_1'], { after: ['pareto'] }),
    st('restart', 'Probar la mejora', 'Arranca la ronda 2.', 'Una mejora no se da por buena sin medirla.', did('line_1', 'restart'), 'fabrica.mejora', ['line_1'], { after: ['cause'] }),
    st('round2', 'Inspeccionar de nuevo', 'Inspecciona las 12 botellas de la ronda 2.', 'Medir después del cambio es la fase "Verificar".', is('line_1', 'done2'), 'fabrica.calidad', ['line_1'], { after: ['restart'] }),
    st('verify', 'Comparar y estandarizar', 'Compara antes y después.', 'Si funcionó, se estandariza (fase "Actuar").', is('line_1', 'verified'), 'fabrica.mejora', ['line_1'], { after: ['round2'] }),
  ],
  guards: [
    { id: 'line_ppe', on: { arch: 'bottling_line', action: ['start', 'resume', 'restart'] }, require: { st: 'player', key: 'ppe', eq: true }, message: 'No puedes operar la línea sin equipo de protección: lentes, tapones auditivos y cofia.', type: 'safety' },
  ],
  quiz: [
    { q: '¿Qué muestra un diagrama de Pareto?', options: ['Los defectos ordenados de mayor a menor frecuencia', 'El costo de cada máquina', 'El orden de las estaciones'], answer: 0, explain: 'Así se identifica el "pocos vitales" que causa la mayoría de los problemas.', skill: 'fabrica.datos' },
    { q: '¿Por qué no basta con poner más inspectores?', options: ['Porque cobran mucho', 'Porque inspeccionar detecta pero no evita el defecto', 'Sí basta'], answer: 1, explain: 'La calidad se construye en el proceso atacando la causa raíz.', skill: 'fabrica.mejora' },
    { q: 'En el ciclo PDCA, ¿qué significa la "C" (Check)?', options: ['Cambiar la máquina', 'Verificar con datos si la mejora funcionó', 'Contratar personal'], answer: 1, explain: 'Planear, Hacer, Verificar, Actuar.', skill: 'fabrica.mejora' },
  ],
  commonErrors: [
    { title: 'Aprobar sin observar', explain: 'Un defecto que pasa llega al cliente.' },
    { title: 'Atacar el defecto menos frecuente', explain: 'Poco impacto para el esfuerzo.' },
    { title: 'No medir después del cambio', explain: 'No sabes si la mejora funcionó.' },
  ],
  outcome: (w) => {
    const l = w.get('line_1');
    if (!l?.state.done2) return null;
    const d1 = Number(l.state.defects1);
    const d2 = Number(l.state.defects2);
    return {
      label: `Defectos: ${d1}/12 → ${d2}/12`,
      quality: d2 < d1 ? 100 : 60,
      details: [`Antes de la mejora: ${Math.round((d1 / 12) * 100)} % de botellas con defecto. Después: ${Math.round((d2 / 12) * 100)} %.`, `El defecto restante es "${DEFECT_LABEL.label}": será la siguiente vuelta del ciclo PDCA.`],
    };
  },
};

// ─────────────────────────────── PRIMEROS AUXILIOS ───────────────────────────────
const M = 'manikin_1';
export const cprAed: ActivityDef = {
  id: 'rcp_dea',
  title: 'RCP y uso del DEA (adulto)',
  domain: 'auxilios',
  scene: 'auxilios',
  giver: 'npc_ana',
  summary: 'Atiende a una persona adulta que se desplomó: asegura la escena, valora, llama al 911, da compresiones de calidad y usa el desfibrilador.',
  objective: 'Mantén la circulación con RCP, aplica la descarga del DEA con seguridad y entrega a los paramédicos.',
  disclaimer:
    'Práctica con maniquí y DEA de entrenamiento. NO sustituye un curso acreditado de primeros auxilios/RCP (por ejemplo, de la Cruz Roja Mexicana). En una emergencia real, llama al 911 y sigue las indicaciones del operador.',
  difficulty: 2,
  estMinutes: 8,
  resetIds: AUXILIOS_MISSION_IDS,
  skills: ['auxilios.escena', 'auxilios.valoracion', 'auxilios.ayuda', 'auxilios.rcp', 'auxilios.dea'],
  uses: ['cpr_manikin', 'aed', 'aed_cabinet', 'extension_cord'],
  steps: [
    st('observe', 'Observar desde lejos', 'Observa a la persona y su entorno antes de acercarte.', 'Si te lastimas, ya son dos víctimas.', did(M, 'examine'), 'auxilios.escena', [M]),
    st('scene', 'Hacer segura la escena', 'Elimina el peligro eléctrico antes de tocar a la persona.', 'Primero tu seguridad, luego la de la víctima.', is('cord_1', 'live', false), 'auxilios.escena', ['cord_1'], { after: ['observe'] }),
    st('response', 'Comprobar si responde', 'Toca sus hombros y pregúntale en voz alta.', 'Si responde, no necesita RCP.', is(M, 'checkedResponse'), 'auxilios.valoracion', [M], { after: ['scene'] }),
    st('call', 'Llamar al 911 y pedir el DEA', 'Llama al 911 en altavoz y pide un desfibrilador.', 'Cada minuto cuenta: la ayuda profesional debe venir en camino cuanto antes.', is(M, 'helpCalled'), 'auxilios.ayuda', [M], { after: ['response'] }),
    st('breathing', 'Revisar la respiración', 'Mira el pecho máximo 10 segundos.', 'Las bocanadas aisladas no son respiración normal.', is(M, 'breathingChecked'), 'auxilios.valoracion', [M], { after: ['response'] }),
    st('hands', 'Colocar las manos', 'Coloca las manos en el centro del pecho.', 'Ahí se comprime el corazón entre el esternón y la columna.', is(M, 'handsPlaced'), 'auxilios.rcp', [M], { after: ['breathing'] }),
    st('rhythm', 'Ritmo y profundidad', 'Define el ritmo y la profundidad correctos.', 'Fuerte y rápido: 100–120/min, 5–6 cm.', is(M, 'rhythmOk'), 'auxilios.rcp', [M], { after: ['hands'] }),
    st('cpr', 'Comprimir', 'Da ciclos de 30 compresiones mientras llega el DEA.', 'Las compresiones mantienen la sangre llegando al cerebro.', is(M, 'cycles', 1), 'auxilios.rcp', [M], { after: ['rhythm'] }),
    st('aed_get', 'Traer el DEA', 'Toma el DEA del gabinete de la pared y colócalo junto a la persona.', 'El DEA puede revertir un paro por fibrilación.', { cond: { slotted: M, tag: 'aed' } }, 'auxilios.dea', ['aed_cab_1', M], { after: ['call'] }),
    st('aed_on', 'Encender el DEA', 'Enciéndelo: te guiará con voz.', 'Sus instrucciones son el procedimiento.', is('aed_1', 'on'), 'auxilios.dea', ['aed_1'], { after: ['aed_get'] }),
    st('pads', 'Colocar los parches', 'Coloca los parches según el dibujo.', 'En diagonal, para que la corriente atraviese el corazón.', is('aed_1', 'pads'), 'auxilios.dea', ['aed_1'], { after: ['aed_on'] }),
    st('analyze', 'Análisis', 'Deja que el DEA analice sin tocar a la persona.', 'El movimiento altera el análisis.', did('aed_1', 'analyze'), 'auxilios.dea', ['aed_1'], { after: ['pads'] }),
    st('shock', 'Descarga segura', 'Asegura que nadie toque a la persona y presiona el botón.', 'La descarga atraviesa a quien esté en contacto.', is('aed_1', 'shocks', 1), 'auxilios.dea', ['aed_1'], { after: ['analyze'] }),
    st('resume', 'Reanudar RCP', 'Reanuda las compresiones de inmediato.', 'Tras la descarga, el corazón necesita ayuda para bombear.', is(M, 'postShockCycles', 1), 'auxilios.rcp', [M], { after: ['shock'] }),
    st('handover', 'Entregar a los paramédicos', 'Informa a los paramédicos lo ocurrido.', 'Un buen reporte acelera la atención.', is(M, 'handedOver'), 'auxilios.ayuda', [M], { after: ['resume'] }),
  ],
  guards: [],
  quiz: [
    { q: '¿Qué haces ANTES de tocar a una persona desplomada?', options: ['Comprobar que la escena es segura', 'Darle agua', 'Sentarla'], answer: 0, explain: 'Si te lastimas, no podrás ayudar.', skill: 'auxilios.escena' },
    { q: 'Ritmo de compresiones en un adulto:', options: ['60 por minuto', '100 a 120 por minuto', '200 por minuto'], answer: 1, explain: 'Con 5–6 cm de profundidad y dejando que el pecho regrese.', skill: 'auxilios.rcp' },
    { q: 'Mientras el DEA analiza o descarga:', options: ['Sigo comprimiendo', 'Nadie toca a la persona', 'Le quito los parches'], answer: 1, explain: 'El movimiento altera el análisis y la descarga atravesaría a quien la toque.', skill: 'auxilios.dea' },
  ],
  commonErrors: [
    { title: 'Tocar a la persona sin revisar peligros', explain: 'Electricidad, tráfico o fuego pueden lesionarte.' },
    { title: 'Confundir bocanadas con respiración', explain: 'La respiración agónica es señal de paro: inicia RCP.' },
    { title: 'Compresiones lentas o superficiales', explain: 'No mueven suficiente sangre.' },
    { title: 'Tocar durante la descarga', explain: 'Riesgo para el rescatista.' },
  ],
};

// ─────────────────────────────── ELECTRÓNICA ───────────────────────────────
export const ledCircuit: ActivityDef = {
  id: 'circuito_led',
  title: 'Encender un LED con la ley de Ohm',
  domain: 'electronica',
  scene: 'electronica',
  giver: 'npc_neto',
  summary: 'Arma en el protoboard un circuito serie con batería de 9 V, interruptor, resistencia y LED: calcula la resistencia, mide con el multímetro y comprueba tus números.',
  objective: 'Enciende el LED con una corriente segura (10–20 mA) y verifica la corriente con el multímetro.',
  disclaimer: 'Práctica de baja tensión (9 V). No apliques esto a la red eléctrica de 127/220 V: puede ser mortal. Las baterías pueden calentarse en cortocircuito: no unas sus terminales.',
  difficulty: 2,
  estMinutes: 8,
  resetIds: ELECTRONICA_MISSION_IDS,
  skills: ['electronica.componentes', 'electronica.medicion', 'electronica.calculo', 'electronica.montaje'],
  uses: ['circuit_board', 'bb_socket', 'bb_switch', 'resistor', 'led_part', 'battery_9v', 'multimeter', 'parts_tray'],
  steps: [
    st('diagram', 'Leer el diagrama', 'Examina el protoboard para ver el diagrama.', 'Un circuito en serie tiene un solo camino para la corriente.', did('circuit_1', 'examine'), 'electronica.componentes', ['circuit_1']),
    st('led_id', 'Identificar las patas del LED', 'Examina un LED de la bandeja.', 'El LED tiene polaridad: al revés no enciende.', { did: { arch: 'led_part', action: 'examine' } }, 'electronica.componentes', ['tray_1']),
    st('meter', 'Tomar el multímetro', 'Toma el multímetro de la mesa.', 'Medir es la forma de comprobar lo que calculas.', { cond: { has: 'multimeter' } }, 'electronica.medicion', ['meter_1']),
    st('battery', 'Medir la batería', 'Mide el voltaje de la batería.', 'Saber el voltaje real es el dato de partida del cálculo.', did('bat_1', 'measure_v'), 'electronica.medicion', ['bat_1'], { after: ['meter'] }),
    st('calc', 'Calcular la resistencia', 'Usa la ley de Ohm para elegir la resistencia.', 'Sin resistencia adecuada, el LED se quema.', is('circuit_1', 'calcDone'), 'electronica.calculo', ['circuit_1']),
    st('measure_r', 'Comprobar la resistencia', 'Mide con el multímetro la resistencia que vas a usar.', 'Las bandas de color pueden confundirse: medir lo confirma.', { did: { arch: 'resistor', action: 'measure' } }, 'electronica.medicion', ['tray_1'], { after: ['meter'] }),
    st('res', 'Insertar la resistencia', 'Inserta la resistencia en su hilera.', 'Limita la corriente.', { cond: { slotted: 'bb_res', tag: 'resistor' } }, 'electronica.montaje', ['bb_res'], { after: ['calc'] }),
    st('led', 'Insertar el LED', 'Inserta el LED con la pata larga hacia el positivo.', 'El ánodo va hacia el positivo.', { cond: { slotted: 'bb_led', tag: 'led' } }, 'electronica.montaje', ['bb_led']),
    st('power', 'Conectar la batería al final', 'Con el interruptor abierto, conecta la batería.', 'La fuente se conecta al final, con el circuito apagado.', { cond: { slotted: 'bb_bat', tag: 'battery' } }, 'electronica.montaje', ['bb_bat'], { after: ['res', 'led'] }),
    st('on', 'Encender', 'Cierra el interruptor: el LED debe encender.', 'Comprueba el circuito.', is('circuit_1', 'ledOn'), 'electronica.montaje', ['sw_1'], { after: ['power'] }),
    st('measure_i', 'Medir la corriente', 'Mide la corriente con el multímetro en serie.', 'Compara la medición con tu cálculo.', did('circuit_1', 'measure_i'), 'electronica.medicion', ['circuit_1'], { after: ['on'] }),
    st('off', 'Apagar', 'Abre el interruptor al terminar.', 'Una batería conectada sin uso se descarga.', did('sw_1', 'open'), 'electronica.montaje', ['sw_1'], { after: ['measure_i'] }),
  ],
  guards: [],
  quiz: [
    { q: 'Con 9 V y un LED de 2 V, ¿qué corriente pasa con una resistencia de 470 Ω?', options: ['≈ 1.5 mA', '≈ 15 mA', '≈ 150 mA'], answer: 1, explain: 'I = (9 − 2) / 470 ≈ 0.0149 A ≈ 15 mA.', skill: 'electronica.calculo' },
    { q: '¿Qué pasa si conectas el LED al revés?', options: ['Brilla más', 'No enciende: el diodo bloquea la corriente', 'Se quema de inmediato'], answer: 1, explain: 'Un diodo conduce en un solo sentido (con 9 V inverso un LED común puede incluso dañarse a la larga).', skill: 'electronica.componentes' },
    { q: '¿Cómo se conecta el multímetro para medir corriente?', options: ['En paralelo con el LED', 'En serie, abriendo el circuito', 'Tocando solo un cable'], answer: 1, explain: 'La corriente debe pasar a través del medidor.', skill: 'electronica.medicion' },
  ],
  commonErrors: [
    { title: 'LED sin resistencia', explain: 'Se quema en milisegundos.' },
    { title: 'Redondear la resistencia hacia abajo', explain: 'Más corriente de la permitida.' },
    { title: 'Cambiar componentes con el circuito energizado', explain: 'Chispas, cortos y componentes dañados.' },
  ],
  outcome: (w) => {
    const c = w.get('circuit_1');
    if (!c) return null;
    const sock = w.get('bb_res');
    const res = sock?.state.occupant ? w.get(String(sock.state.occupant)) : undefined;
    const ohms = res ? Number(res.params.ohms) : 0;
    const details: string[] = [];
    let q = 100;
    if (c.state.everBurnt) {
      q -= 40;
      details.push('Se quemó un LED por exceso de corriente: siempre calcula la resistencia antes de energizar.');
    }
    if (w.get('bb_led')?.state.everReversed) {
      q -= 15;
      details.push('El LED se colocó al revés en algún momento: revisa la pata larga (ánodo).');
    }
    if (ohms) {
      const i = ledCurrent(ohms);
      if (i > 20) {
        q -= 20;
        details.push(`Con ${ohms} Ω la corriente es ${i} mA: arriba de 20 mA el LED dura menos.`);
      } else if (i < 10) {
        q -= 10;
        details.push(`Con ${ohms} Ω la corriente es ${i} mA: funciona, pero el brillo es tenue.`);
      } else details.push(`Con ${ohms} Ω la corriente es ${i} mA: dentro del rango ideal.`);
    }
    return { label: q >= 85 ? 'Circuito correcto' : q >= 50 ? 'Circuito funcional con fallas' : 'Circuito con daños', quality: Math.max(0, q), details };
  },
};

// ─────────────────────────────── NEGOCIOS ───────────────────────────────
const C = 'client_1';
export const serviceQuote: ActivityDef = {
  id: 'cotizar_servicio',
  title: 'Cotizar y negociar un servicio',
  domain: 'negocios',
  scene: 'negocios',
  giver: 'npc_marisol',
  summary: 'Atiende a una clienta del taller: entiende su problema, calcula tus costos, fija un precio con margen, explica con honestidad, negocia una contraoferta y registra la venta.',
  objective: 'Cierra una venta justa por escrito, con utilidad para el negocio y confianza para la clienta.',
  disclaimer: 'Cifras ficticias con fines educativos. Para facturación, impuestos (IVA/ISR) y contratos reales, consulta a un contador o asesor.',
  difficulty: 2,
  estMinutes: 7,
  resetIds: NEGOCIOS_MISSION_IDS,
  skills: ['negocios.servicio', 'negocios.costos', 'negocios.negociacion'],
  uses: ['biz_client', 'biz_doc', 'biz_desk', 'biz_board'],
  steps: [
    st('board', 'Repasar conceptos', 'Lee el pizarrón de finanzas.', 'Costo, precio y utilidad no son lo mismo.', did('board_biz', 'examine'), 'negocios.costos', ['board_biz'], { optional: true }),
    st('interview', 'Escuchar a la clienta', 'Atiende a la clienta y entiende su problema.', 'Diagnosticar antes de vender.', is(C, 'interviewed'), 'negocios.servicio', [C]),
    st('report', 'Leer el diagnóstico', 'Lee el reporte del mecánico en el escritorio.', 'El precio sale de datos, no de una corazonada.', is(C, 'reportRead'), 'negocios.costos', ['report_1'], { after: ['interview'] }),
    st('cost', 'Calcular el costo', 'En el escritorio, calcula el costo del trabajo.', 'Es el piso: por debajo pierdes dinero.', is(C, 'costKnown'), 'negocios.costos', ['desk_1'], { after: ['report'] }),
    st('price', 'Fijar el precio', 'Aplica el margen del 20 %.', 'El margen paga gastos del negocio y genera utilidad.', is(C, 'priced'), 'negocios.costos', ['desk_1'], { after: ['cost'] }),
    st('explain', 'Explicar con honestidad', 'Explica el diagnóstico a la clienta.', 'La confianza es el activo más valioso de un negocio.', is(C, 'honest'), 'negocios.servicio', [C], { after: ['report'] }),
    st('quote', 'Entregar la cotización', 'Entrega la cotización por escrito.', 'Por escrito evita malentendidos.', is(C, 'quoted'), 'negocios.servicio', [C], { after: ['price', 'explain'] }),
    st('negotiate', 'Negociar', 'Responde a la contraoferta.', 'Concede valor sin regalar tu margen.', is(C, 'negotiated'), 'negocios.negociacion', [C], { after: ['quote'] }),
    st('order', 'Orden de trabajo', 'Elabora y firma la orden de trabajo.', 'Precio, alcance, garantía y fecha por escrito.', is(C, 'signed'), 'negocios.servicio', ['desk_1'], { after: ['negotiate'] }),
    st('ledger', 'Registrar la venta', 'Registra la venta y su utilidad.', 'Sin registros no sabes si tu negocio gana.', is(C, 'recorded'), 'negocios.costos', ['desk_1'], { after: ['order'] }),
  ],
  guards: [],
  quiz: [
    { q: 'Utilidad es:', options: ['Todo lo que cobras', 'Lo que cobras menos lo que te cuesta', 'El precio con IVA'], answer: 1, explain: 'Utilidad = ingreso − costo.', skill: 'negocios.costos' },
    { q: 'Un margen del 20 % sobre $1,000 de costo da un precio de:', options: ['$1,020', '$1,200', '$1,250'], answer: 1, explain: '1,000 × 1.20 = 1,200.', skill: 'negocios.costos' },
    { q: 'En una negociación ganar-ganar:', options: ['Uno gana todo y el otro pierde', 'Ambas partes obtienen algo de valor', 'Se cede siempre al cliente'], answer: 1, explain: 'Conceder valor (garantía, plazo) sin regalar tu margen.', skill: 'negocios.negociacion' },
  ],
  commonErrors: [
    { title: 'Cotizar sin diagnóstico', explain: 'Precio adivinado = pérdida o desconfianza.' },
    { title: 'Olvidar costos pequeños', explain: 'Los insumos se comen la utilidad.' },
    { title: 'Vender lo innecesario o exagerar', explain: 'Pierdes la confianza del cliente.' },
  ],
};

export const EXTRA_ACTIVITIES = [leakyFaucet, groceryRun, qualityControl, cprAed, ledCircuit, serviceQuote];
