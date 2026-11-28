import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/core/scenes';
import { ActivityRuntime } from '../src/core/activities/ActivityRuntime';
import { bikeRepair, engineAssembly } from '../src/core/activities/engineBike';
import { cprAed, groceryRun, leakyFaucet, ledCircuit, qualityControl, serviceQuote } from '../src/core/activities/extra';
import { ACTIVITIES } from '../src/core/activities';
import { ROUND1, ROUND2 } from '../src/core/library/factory';
import { ledCurrent } from '../src/core/library/electronics';
import { rateBasket } from '../src/core/library/market';
import type { ActivityDef } from '../src/core/activities/types';
import { SKILL_BY_ID } from '../src/core/learning/skills';
import { createRegistry } from '../src/core/library';
import type { World } from '../src/core/sim/World';
import { ok, no } from './helpers';

function setup(def: ActivityDef, mode: 'guided' | 'practice' | 'challenge' = 'challenge') {
  const w = createWorld();
  const rt = new ActivityRuntime(def, w, mode);
  rt.start();
  return { w, rt };
}

function tick(w: World, rt: ActivityRuntime, seconds: number) {
  for (let t = 0; t < seconds; t += 0.1) {
    w.tick(0.1);
    rt.update();
  }
}

const allQuizRight = (def: ActivityDef) => def.quiz.map((q) => q.answer);

function finish(rt: ActivityRuntime) {
  expect(rt.status).toBe('complete');
  rt.answerQuiz(allQuizRight(rt.def));
  return rt.evaluate();
}

describe('Catálogo de actividades', () => {
  it('todas las actividades tienen escena, pasos, quiz, aviso y objetos existentes', () => {
    const w = createWorld();
    const ids = new Set<string>();
    for (const a of ACTIVITIES) {
      expect(ids.has(a.id), a.id).toBe(false);
      ids.add(a.id);
      expect(a.steps.length).toBeGreaterThan(3);
      expect(a.quiz.length).toBeGreaterThan(1);
      expect(a.disclaimer.length).toBeGreaterThan(20);
      for (const id of a.resetIds) expect(w.get(id), `${a.id}: ${id}`).toBeTruthy();
      if (a.giver) expect(w.get(a.giver), a.giver).toBeTruthy();
      for (const s of a.steps) for (const f of s.focus ?? []) expect(w.get(f), `${a.id}.${s.id}: ${f}`).toBeTruthy();
      for (const s of a.steps) expect(SKILL_BY_ID.has(s.skill), `${a.id}.${s.id}: ${s.skill}`).toBe(true);
      for (const q of a.quiz) expect(SKILL_BY_ID.has(q.skill), `${a.id} quiz: ${q.skill}`).toBe(true);
      for (const u of a.uses ?? []) expect(w.reg.archetypes.has(u), `${a.id} usa ${u}`).toBe(true);
    }
  });

  it('las habilidades de todas las acciones existen en el mapa de habilidades', () => {
    for (const a of createRegistry().archetypes.values()) {
      for (const act of a.actions) if (act.skill) expect(SKILL_BY_ID.has(act.skill), `${a.id}.${act.id}: ${act.skill}`).toBe(true);
    }
  });
});

describe('Ensamble de motor', () => {
  it('ensamble completo en orden: el motor arranca y la misión se completa', () => {
    const { w, rt } = setup(engineAssembly);
    ok(w, 'engine_1', 'examine');
    ok(w, 'tool_torque', 'pickup');
    ok(w, 'tool_ring', 'pickup');
    ok(w, 'tool_oilcan', 'pickup');
    ok(w, 'engine_1', 'lube');
    ok(w, 'p_crank', 'pickup');
    ok(w, 'engine_1', 'install_crank');
    w.equip('tool_torque');
    ok(w, 'engine_1', 'torque_mains', 'center');
    for (let i = 1; i <= 4; i++) {
      ok(w, `p_piston_${i}`, 'pickup');
      ok(w, 'engine_1', 'install_piston');
    }
    w.equip('tool_torque');
    ok(w, 'engine_1', 'torque_rods');
    ok(w, 'p_pan', 'pickup');
    ok(w, 'engine_1', 'install_oil_pan');
    ok(w, 'p_gasket', 'pickup');
    ok(w, 'engine_1', 'install_gasket');
    ok(w, 'p_head', 'pickup');
    ok(w, 'engine_1', 'install_head');
    w.equip('tool_torque');
    ok(w, 'engine_1', 'torque_head', 'spiral');
    ok(w, 'p_cam', 'pickup');
    ok(w, 'engine_1', 'install_cam');
    ok(w, 'engine_1', 'align_timing', 'marks');
    ok(w, 'p_belt', 'pickup');
    ok(w, 'engine_1', 'install_belt');
    w.equip('tool_torque');
    ok(w, 'engine_1', 'turn_by_hand');
    ok(w, 'p_plugs', 'pickup');
    ok(w, 'engine_1', 'install_plugs');
    no(w, 'engine_1', 'start', 'blocked'); // sin aceite
    w.equip('tool_oilcan');
    ok(w, 'engine_1', 'fill_oil');
    ok(w, 'engine_1', 'start');
    ok(w, 'engine_1', 'explain_cycle', 'exp');
    rt.update();
    const ev = finish(rt);
    expect(ev.passed).toBe(true);
    expect(ev.stats.safety).toBe(1); // el intento de arrancar sin aceite se registra
  });

  it('reglas de orden: sin junta no hay cabeza, sin marcas no hay banda, sin lubricar no hay cigüeñal', () => {
    const { w } = setup(engineAssembly);
    ok(w, 'p_crank', 'pickup');
    const r = no(w, 'engine_1', 'install_crank', 'blocked');
    expect(r.mistake?.type).toBe('order');
    const wrong = w.perform('engine_1', 'torque_mains', { choice: 'end' });
    expect(wrong.ok).toBe(false);
  });
});

describe('Ponchadura de bicicleta', () => {
  it('reparación completa con espera real del pegamento', () => {
    const { w, rt } = setup(bikeRepair);
    ok(w, 'bike_1', 'examine');
    no(w, 'bike_wheel_r', 'remove', 'blocked'); // freno cerrado
    ok(w, 'bike_1', 'open_brake');
    ok(w, 'bike_1', 'open_qr');
    ok(w, 'bike_wheel_r', 'remove');
    w.drop('taller', [2, 0, 3.6]);
    ok(w, 'tool_levers', 'pickup');
    ok(w, 'bike_wheel_r', 'lever_off');
    ok(w, 'bike_wheel_r', 'take_tube');
    ok(w, 'tool_pump', 'pickup');
    ok(w, 'bike_tube_1', 'inflate_bit');
    w.equip('bike_tube_1');
    ok(w, 'tub_1', 'dunk');
    ok(w, 'tool_patch', 'pickup');
    ok(w, 'bike_tube_1', 'sand');
    ok(w, 'bike_tube_1', 'glue');
    const early = no(w, 'bike_tube_1', 'patch', 'blocked');
    expect(early.message).toMatch(/mate/);
    tick(w, rt, 21);
    ok(w, 'bike_tube_1', 'patch');
    w.equip('bike_tube_1');
    ok(w, 'bike_wheel_r', 'insert_tube');
    ok(w, 'bike_wheel_r', 'seat_tire');
    w.equip('tool_pump');
    ok(w, 'bike_wheel_r', 'pump');
    ok(w, 'bike_wheel_r', 'pump');
    ok(w, 'bike_wheel_r', 'pump');
    expect(w.get('bike_wheel_r')!.state.pressure).toBe(45);
    ok(w, 'bike_wheel_r', 'pickup');
    ok(w, 'bike_1', 'mount_wheel');
    ok(w, 'bike_1', 'close_qr');
    ok(w, 'bike_1', 'close_brake');
    ok(w, 'bike_1', 'spin');
    rt.update();
    const ev = finish(rt);
    expect(ev.passed).toBe(true);
  });
});

describe('Casa: llave que gotea', () => {
  function toWasher(w: World) {
    ok(w, 'faucet_1', 'examine');
    ok(w, 'toolbox_1', 'open');
    ok(w, 'tool_screwdriver', 'pickup');
    ok(w, 'tool_perica', 'pickup');
    ok(w, 'washer_new', 'pickup');
  }

  it('reparación limpia: sin goteo, agua restablecida y riesgo eléctrico asegurado', () => {
    const { w, rt } = setup(leakyFaucet);
    toWasher(w);
    w.equip('tool_screwdriver');
    const r = no(w, 'faucet_1', 'remove_handle', 'blocked');
    expect(r.mistake?.type).toBe('safety');
    ok(w, 'valve_1', 'close');
    ok(w, 'faucet_1', 'open_tap');
    expect(w.get('faucet_1')!.state.relieved).toBe(true);
    ok(w, 'faucet_1', 'remove_handle');
    w.equip('tool_perica');
    ok(w, 'faucet_1', 'remove_nut');
    ok(w, 'faucet_1', 'remove_washer');
    w.equip('washer_new');
    ok(w, 'faucet_1', 'install_washer');
    w.equip('tool_perica');
    ok(w, 'faucet_1', 'install_nut');
    w.equip('tool_screwdriver');
    ok(w, 'faucet_1', 'install_handle');
    no(w, 'faucet_1', 'test', 'blocked'); // falta abrir la llave de paso
    ok(w, 'valve_1', 'half');
    tick(w, rt, 1);
    expect(w.get('faucet_1')!.state.drips).toBe(0);
    ok(w, 'faucet_1', 'test');
    ok(w, 'valve_1', 'open');
    ok(w, 'toolbox_1', 'store');
    w.equip('tool_perica');
    ok(w, 'toolbox_1', 'store');
    ok(w, 'panel_1', 'examine');
    ok(w, 'panel_1', 'cut_circuit');
    rt.update();
    const ev = finish(rt);
    expect(ev.passed).toBe(true);
    expect(ev.outcome?.quality).toBe(100);
  });

  it('desarmar con presión provoca un chorro que detiene la misión hasta cerrar la llave de paso', () => {
    const { w, rt } = setup(leakyFaucet);
    toWasher(w);
    ok(w, 'valve_1', 'close');
    ok(w, 'faucet_1', 'open_tap');
    w.equip('tool_screwdriver');
    ok(w, 'faucet_1', 'remove_handle');
    ok(w, 'valve_1', 'half'); // error: reabrir antes de tiempo
    w.equip('tool_perica');
    ok(w, 'faucet_1', 'remove_nut');
    tick(w, rt, 0.3);
    expect(w.get('faucet_1')!.state.drips).toBe(3);
    expect(rt.status).toBe('halted');
    ok(w, 'valve_1', 'close');
    tick(w, rt, 0.3);
    expect(rt.status).toBe('active');
    expect(rt.steps.reopen.outOfOrder).toBe(true);
  });
});

describe('Súper: mandado con presupuesto', () => {
  it('canasta óptima dentro del presupuesto', () => {
    const { w, rt } = setup(groceryRun);
    ok(w, 'list_1', 'examine');
    ok(w, 'pr_egg6', 'examine');
    ok(w, 'pr_egg12', 'examine');
    for (const p of ['pr_egg12', 'pr_tomato', 'pr_onion', 'pr_chile', 'pr_oil500']) ok(w, p, 'to_cart');
    tick(w, rt, 0.2);
    expect(w.get('cart_1')!.state.total).toBe(126);
    ok(w, 'register_1', 'pay');
    rt.update();
    const ev = finish(rt);
    expect(ev.outcome?.quality).toBe(100);
    expect(w.get('register_1')!.state.change).toBe(24);
    expect(ev.passed).toBe(true);
  });

  it('no se puede pagar por encima del presupuesto; regresar productos lo resuelve', () => {
    const { w } = setup(groceryRun);
    for (const p of ['pr_egg30', 'pr_tomato', 'pr_onion', 'pr_chile', 'pr_oil1l']) ok(w, p, 'to_cart');
    const r = no(w, 'register_1', 'pay', 'blocked');
    expect(r.message).toMatch(/216/);
    ok(w, 'pr_egg30', 'return');
    ok(w, 'pr_egg12', 'to_cart');
    ok(w, 'register_1', 'pay');
  });

  it('la evaluación de la canasta detecta pocos huevos, mal precio unitario, producto dañado y extras', () => {
    const w = createWorld();
    const items = ['pr_egg6', 'pr_tomato_bad', 'pr_onion', 'pr_chile', 'pr_oil500', 'pr_soda'].map((id) => w.get(id)!);
    const r = rateBasket(items);
    expect(r.quality).toBe(100 - 20 - 10 - 15 - 10);
    expect(r.notes.join(' ')).toMatch(/6 huevos/);
  });
});

describe('Fábrica: control de calidad', () => {
  it('ciclo PDCA completo con datos reproducibles', () => {
    const { w, rt } = setup(qualityControl);
    const g = no(w, 'line_1', 'start', 'guard');
    expect(g.mistake?.type).toBe('safety');
    ok(w, 'ppe_1', 'wear');
    ok(w, 'flow_1', 'examine');
    ok(w, 'line_1', 'start');
    // Un error de identificación se rechaza y se explica.
    const bad = no(w, 'bottle_0', 'qc_fill', 'blocked');
    expect(bad.mistake?.type).toBe('identification');
    ROUND1.forEach((d, i) => ok(w, `bottle_${i}`, 'qc_' + d));
    expect(w.get('line_1')!.state.defects1).toBe(7);
    ok(w, 'line_1', 'pareto', 'fill');
    ok(w, 'line_1', 'root_cause', 'nozzle');
    ok(w, 'line_1', 'restart');
    ROUND2.forEach((d, i) => ok(w, `bottle_${i}`, 'qc_' + d));
    ok(w, 'line_1', 'verify', 'yes');
    rt.update();
    const ev = finish(rt);
    expect(ev.outcome?.label).toBe('Defectos: 7/12 → 1/12');
    expect(ev.passed).toBe(true);
  });
});

describe('Primeros auxilios: RCP y DEA', () => {
  it('secuencia completa con escena segura, DEA y entrega', () => {
    const { w, rt } = setup(cprAed);
    ok(w, 'manikin_1', 'examine');
    const unsafe = no(w, 'manikin_1', 'check_response', 'blocked');
    expect(unsafe.mistake?.type).toBe('safety');
    ok(w, 'cord_1', 'unplug');
    ok(w, 'manikin_1', 'check_response');
    ok(w, 'manikin_1', 'call_911');
    ok(w, 'manikin_1', 'check_breathing');
    expect(w.perform('manikin_1', 'place_hands', { choice: 'left' }).code).toBe('wrong_choice');
    ok(w, 'manikin_1', 'place_hands', 'sternum');
    ok(w, 'manikin_1', 'set_rhythm', 'ok');
    ok(w, 'manikin_1', 'compress');
    ok(w, 'aed_cab_1', 'open');
    ok(w, 'aed_1', 'pickup');
    ok(w, 'manikin_1', 'place_aed');
    ok(w, 'aed_1', 'power');
    ok(w, 'aed_1', 'pads', 'ok');
    ok(w, 'aed_1', 'analyze');
    no(w, 'manikin_1', 'compress', 'blocked'); // nadie toca durante el análisis
    expect(w.perform('aed_1', 'shock', { choice: 'hold' }).ok).toBe(false);
    ok(w, 'aed_1', 'shock', 'clear');
    ok(w, 'manikin_1', 'compress');
    expect(w.get('manikin_1')!.state.emsArrived).toBe(true);
    ok(w, 'manikin_1', 'handover', 'report');
    rt.update();
    const ev = finish(rt);
    expect(ev.completed).toBe(true);
    expect(ev.stats.safety).toBeGreaterThan(0);
  });
});

describe('Electrónica: circuito LED', () => {
  function common(w: World) {
    ok(w, 'circuit_1', 'examine');
    ok(w, 'led_1', 'examine');
    ok(w, 'meter_1', 'pickup');
    ok(w, 'bat_1', 'measure_v');
    ok(w, 'circuit_1', 'calc', 'r470');
  }

  it('la corriente sale de la ley de Ohm', () => {
    expect(ledCurrent(470)).toBeCloseTo(14.9, 1);
    expect(ledCurrent(10)).toBe(700);
  });

  it('circuito correcto: el LED enciende a ~15 mA y se mide', () => {
    const { w, rt } = setup(ledCircuit);
    common(w);
    ok(w, 'res_470', 'measure');
    ok(w, 'res_470', 'pickup');
    ok(w, 'bb_res', 'place');
    ok(w, 'led_1', 'pickup');
    ok(w, 'bb_led', 'place_led');
    ok(w, 'bat_1', 'pickup');
    ok(w, 'bb_bat', 'place');
    const r = ok(w, 'sw_1', 'close');
    expect(r.message).toMatch(/enciende/);
    expect(w.get('circuit_1')!.state.current).toBeCloseTo(14.9, 1);
    ok(w, 'circuit_1', 'measure_i');
    ok(w, 'sw_1', 'open');
    rt.update();
    const ev = finish(rt);
    expect(ev.outcome?.quality).toBe(100);
    expect(ev.passed).toBe(true);
  });

  it('LED invertido no enciende; resistencia de 10 Ω lo quema (consecuencias simuladas)', () => {
    const { w, rt } = setup(ledCircuit);
    common(w);
    ok(w, 'res_10', 'pickup');
    ok(w, 'bb_res', 'place');
    ok(w, 'led_1', 'pickup');
    ok(w, 'bb_led', 'place_led_rev');
    ok(w, 'bat_1', 'pickup');
    ok(w, 'bb_bat', 'place');
    expect(ok(w, 'sw_1', 'close').message).toMatch(/al revés/);
    // Cambiar con el circuito energizado está prohibido.
    ok(w, 'led_1', 'pickup');
    const hot = no(w, 'bb_led', 'place_led');
    expect(hot.ok).toBe(false);
    ok(w, 'sw_1', 'open');
    w.equip('led_1');
    ok(w, 'bb_led', 'place_led');
    expect(ok(w, 'sw_1', 'close').message).toMatch(/quemó/);
    expect(w.get('led_1')!.state.burnt).toBe(true);
    tick(w, rt, 0.2);
    expect(w.get('circuit_1')!.state.ledOn).toBe(false);
    // Recuperación: abrir, cambiar resistencia y LED.
    ok(w, 'sw_1', 'open');
    ok(w, 'led_1', 'pickup');
    ok(w, 'res_10', 'pickup');
    ok(w, 'res_470', 'pickup');
    ok(w, 'bb_res', 'place');
    ok(w, 'led_2', 'pickup');
    ok(w, 'bb_led', 'place_led');
    ok(w, 'sw_1', 'close');
    expect(w.get('circuit_1')!.state.ledOn).toBe(true);
    ok(w, 'res_10', 'measure');
    ok(w, 'circuit_1', 'measure_i');
    ok(w, 'sw_1', 'open');
    rt.update();
    const ev = finish(rt);
    expect(ev.outcome!.quality).toBe(100 - 40 - 15);
  });
});

describe('Negocios: cotizar y negociar', () => {
  it('venta justa por escrito con utilidad registrada', () => {
    const { w, rt } = setup(serviceQuote);
    no(w, 'report_1', 'read', 'blocked');
    ok(w, 'client_1', 'interview', 'open');
    ok(w, 'report_1', 'read');
    expect(w.perform('desk_1', 'cost', { choice: 'noSupplies' }).ok).toBe(false);
    ok(w, 'desk_1', 'cost', 'ok');
    ok(w, 'desk_1', 'price', 'ok');
    no(w, 'client_1', 'present', 'blocked');
    ok(w, 'client_1', 'explain', 'evidence');
    ok(w, 'client_1', 'present');
    expect(w.perform('client_1', 'negotiate', { choice: 'cheap' }).ok).toBe(false);
    ok(w, 'client_1', 'negotiate', 'fair');
    ok(w, 'desk_1', 'order');
    ok(w, 'desk_1', 'ledger', 'ok');
    rt.update();
    const ev = finish(rt);
    expect(w.get('client_1')!.state.deal).toBe(1350);
    expect(ev.completed).toBe(true);
  });
});

describe('Encadenar actividades', () => {
  it('al iniciar otra actividad, lo que se traía en el inventario regresa a su lugar', () => {
    const { w } = setup(engineAssembly);
    for (const id of ['tool_torque', 'tool_ring', 'tool_oilcan', 'p_crank', 'p_head', 'p_cam', 'p_belt', 'p_pan', 'p_plugs']) ok(w, id, 'pickup');
    expect(w.inventory.length).toBe(9);
    const rt = new ActivityRuntime(cprAed, w, 'guided');
    rt.start();
    expect(w.inventory.length).toBe(0);
    expect(w.get('tool_torque')!.loc).toEqual({ t: 'in', box: 'shelf_parts' });
    ok(w, 'aed_cab_1', 'open');
    ok(w, 'aed_1', 'pickup');
  });
});
