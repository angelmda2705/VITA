import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/core/scenes';
import { ActivityRuntime } from '../src/core/activities/ActivityRuntime';
import { tireChange } from '../src/core/activities/tireChange';
import { ok, no } from './helpers';

const STAR = [0, 2, 4, 1, 3];

function setup(mode: 'guided' | 'practice' | 'challenge' = 'guided') {
  const w = createWorld();
  const rt = new ActivityRuntime(tireChange, w, mode);
  rt.start();
  return { w, rt };
}

function doCorrectProcedure(w: ReturnType<typeof createWorld>) {
  ok(w, 'car_1', 'examine');
  ok(w, 'wheel_fl', 'examine');
  ok(w, 'bay_1', 'evaluate', 'flat');
  ok(w, 'car_1', 'brake_on');
  ok(w, 'car_1', 'hazards_on');
  ok(w, 'trunk_1', 'open');
  ok(w, 'chock_1', 'pickup');
  ok(w, 'chock_rr', 'place');
  ok(w, 'wheel_fl', 'identify_fasteners', 'lugs');
  ok(w, 'wrench_1', 'pickup');
  for (const i of STAR) ok(w, `lug_fl_${i}`, 'loosen');
  ok(w, 'jack_1', 'pickup');
  ok(w, 'lp_ok', 'place');
  ok(w, 'jack_1', 'raise');
  ok(w, 'jack_1', 'raise');
  for (let i = 0; i < 5; i++) ok(w, `lug_fl_${i}`, 'unscrew');
  ok(w, 'wheel_fl', 'remove');
  w.drop('taller', [-5, 0, -1]);
  ok(w, 'gauge_1', 'pickup');
  ok(w, 'wheel_spare', 'check_pressure');
  ok(w, 'rack_1', 'store'); // cuelga el manómetro
  ok(w, 'wheel_spare', 'pickup');
  ok(w, 'hub_fl', 'place');
  for (let i = 0; i < 5; i++) ok(w, `lug_fl_${i}`, 'thread');
  ok(w, 'jack_1', 'lower');
  ok(w, 'jack_1', 'lower');
  w.equip('wrench_1');
  for (const i of [1, 3, 0, 2, 4]) ok(w, `lug_fl_${i}`, 'torque');
  ok(w, 'car_1', 'final_check');
  // Guardar
  ok(w, 'trunk_1', 'store'); // llave de cruz
  ok(w, 'jack_1', 'pickup');
  ok(w, 'trunk_1', 'store');
  ok(w, 'wheel_fl', 'pickup');
  ok(w, 'trunk_1', 'store');
  ok(w, 'chock_1', 'pickup');
  ok(w, 'rack_1', 'store');
  ok(w, 'trunk_1', 'close');
}

describe('Misión: cambiar una llanta', () => {
  it('se completa con el procedimiento correcto y obtiene puntuación alta', () => {
    const { w, rt } = setup('challenge');
    doCorrectProcedure(w);
    expect(rt.status).toBe('complete');
    rt.answerQuiz(tireChange.quiz.map((q) => q.answer));
    const ev = rt.evaluate();
    expect(ev.completed).toBe(true);
    expect(ev.stats.mistakes).toBe(0);
    expect(ev.score).toBeGreaterThanOrEqual(95);
    expect(ev.passed).toBe(true);
    expect(w.get('car_1')!.state.lift).toBe(0);
    expect(w.get('hub_fl')!.state.occupant).toBe('wheel_spare');
  });

  it('no permite retirar la rueda con los birlos apretados', () => {
    const { w } = setup();
    const r = no(w, 'wheel_fl', 'remove', 'blocked');
    expect(r.message).toMatch(/birlo/);
    expect(w.get('wheel_fl')!.loc.t).toBe('slot');
  });

  it('no deja instalar una rueda en un cubo ocupado (la acción ni siquiera es visible)', () => {
    const { w } = setup();
    ok(w, 'trunk_1', 'open');
    ok(w, 'wheel_spare', 'pickup');
    const acts = w.actionsFor('hub_fl').map((a) => a.def.id);
    expect(acts).not.toContain('place');
    expect(w.perform('hub_fl', 'place').code).toBe('invalid');
  });

  it('elevar antes de aflojar impide aflojar los birlos (la rueda gira en el aire)', () => {
    const { w, rt } = setup();
    ok(w, 'bay_1', 'evaluate', 'flat');
    ok(w, 'car_1', 'brake_on');
    ok(w, 'chock_1', 'pickup');
    ok(w, 'chock_rr', 'place');
    ok(w, 'trunk_1', 'open');
    ok(w, 'jack_1', 'pickup');
    ok(w, 'lp_ok', 'place');
    ok(w, 'jack_1', 'raise');
    ok(w, 'wrench_1', 'pickup');
    const r = no(w, 'lug_fl_0', 'loosen', 'blocked');
    expect(r.mistake?.type).toBe('order');
    expect(r.message).toMatch(/en el aire/);
    expect(rt.evaluate().stats.orderErrors).toBeGreaterThan(0);
  });

  it('el gato en la defensa no eleva el auto y explica por qué', () => {
    const { w } = setup();
    ok(w, 'bay_1', 'evaluate', 'flat');
    ok(w, 'car_1', 'brake_on');
    ok(w, 'chock_1', 'pickup');
    ok(w, 'chock_rr', 'place');
    ok(w, 'trunk_1', 'open');
    ok(w, 'jack_1', 'pickup');
    ok(w, 'lp_bumper', 'place');
    const r = no(w, 'jack_1', 'raise', 'blocked');
    expect(r.message).toMatch(/plástico/);
    expect(r.mistake?.type).toBe('safety');
    expect(w.get('car_1')!.state.lift).toBe(0);
  });

  it('la misión se detiene si se intenta elevar sin freno de mano', () => {
    const { w } = setup();
    ok(w, 'bay_1', 'evaluate', 'flat');
    ok(w, 'chock_1', 'pickup');
    ok(w, 'chock_rr', 'place');
    ok(w, 'trunk_1', 'open');
    ok(w, 'jack_1', 'pickup');
    ok(w, 'lp_ok', 'place');
    const r = no(w, 'jack_1', 'raise', 'guard');
    expect(r.message).toMatch(/freno de mano/);
    ok(w, 'car_1', 'brake_on');
    ok(w, 'jack_1', 'raise');
  });

  it('exige el patrón en estrella al aflojar y apretar', () => {
    const { w } = setup();
    ok(w, 'car_1', 'brake_on');
    ok(w, 'trunk_1', 'open');
    ok(w, 'wrench_1', 'pickup');
    ok(w, 'lug_fl_0', 'loosen');
    const r = no(w, 'lug_fl_1', 'loosen', 'blocked');
    expect(r.message).toMatch(/estrella/);
    ok(w, 'lug_fl_2', 'loosen');
  });

  it('no permite quitar el freno de mano con el auto elevado', () => {
    const { w } = setup();
    ok(w, 'bay_1', 'evaluate', 'flat');
    ok(w, 'car_1', 'brake_on');
    ok(w, 'chock_1', 'pickup');
    ok(w, 'chock_rr', 'place');
    ok(w, 'trunk_1', 'open');
    ok(w, 'jack_1', 'pickup');
    ok(w, 'lp_ok', 'place');
    ok(w, 'jack_1', 'raise');
    const r = no(w, 'car_1', 'brake_off', 'blocked');
    expect(r.mistake?.type).toBe('safety');
  });

  it('detiene la misión si se retira la calza con el auto elevado y se reanuda al corregir', () => {
    const { w, rt } = setup();
    ok(w, 'bay_1', 'evaluate', 'flat');
    ok(w, 'car_1', 'brake_on');
    ok(w, 'chock_1', 'pickup');
    ok(w, 'chock_rr', 'place');
    ok(w, 'trunk_1', 'open');
    ok(w, 'jack_1', 'pickup');
    ok(w, 'lp_ok', 'place');
    ok(w, 'jack_1', 'raise');
    ok(w, 'chock_1', 'pickup');
    expect(rt.status).toBe('halted');
    ok(w, 'chock_rr', 'place');
    expect(rt.status).toBe('active');
  });

  it('identificación incorrecta se registra como error de identificación', () => {
    const { w, rt } = setup();
    const r = w.perform('wheel_fl', 'identify_fasteners', { choice: 'fender' });
    expect(r.code).toBe('wrong_choice');
    const ev = rt.evaluate();
    expect(ev.mistakes.some((m) => m.type === 'identification')).toBe(true);
  });

  it('se puede repetir: reiniciar restaura el estado inicial', () => {
    const { w } = setup();
    doCorrectProcedure(w);
    const rt2 = new ActivityRuntime(tireChange, w, 'practice');
    rt2.start();
    expect(w.get('hub_fl')!.state.occupant).toBe('wheel_fl');
    expect(w.get('wheel_fl')!.state.flat).toBe(true);
    expect(w.get('lug_fl_0')!.state.state).toBe('tight');
    expect(w.get('jack_1')!.loc).toEqual({ t: 'in', box: 'trunk_1' });
    expect(w.inventory).toEqual([]);
    expect(rt2.status).toBe('active');
    expect(rt2.progress().done).toBe(0);
  });

  it('la evaluación solo se basa en acciones registradas (sin acciones no hay avance)', () => {
    const { rt } = setup();
    const ev = rt.evaluate();
    expect(ev.completed).toBe(false);
    expect(ev.criteria.find((c) => c.id === 'completion')!.score).toBe(0);
  });

  it('guarda y restaura el estado del mundo y de la misión', () => {
    const { w, rt } = setup();
    ok(w, 'car_1', 'examine');
    ok(w, 'car_1', 'brake_on');
    const snapW = w.snapshot();
    const snapR = rt.snapshot();
    const w2 = createWorld();
    w2.restore(snapW);
    const rt2 = ActivityRuntime.restore(tireChange, w2, snapR);
    expect(w2.get('car_1')!.state.parkingBrake).toBe(true);
    expect(rt2.steps.examine_car.done).toBe(true);
    ok(w2, 'car_1', 'hazards_on');
    expect(rt2.steps.hazards.done).toBe(true);
  });
});

describe('Par de apriete medido (gesto de la llave)', () => {
  it('un par insuficiente se rechaza; el exceso se acepta pero baja la calidad del resultado', async () => {
    const { ActivityRuntime } = await import('../src/core/activities/ActivityRuntime');
    const { tireChange } = await import('../src/core/activities/tireChange');
    const { createWorld } = await import('../src/core/scenes');
    const w = createWorld();
    const rt = new ActivityRuntime(tireChange, w, 'practice');
    rt.start();
    for (const l of w.withTag('lug:fl')) w.setState(l, 'state', 'snug');
    ok(w, 'trunk_1', 'open');
    ok(w, 'wrench_1', 'pickup');
    const low = w.perform('lug_fl_0', 'torque', { input: 70 });
    expect(low.ok).toBe(false);
    expect(low.mistake?.type).toBe('physics');
    expect(low.message).toMatch(/70 N·m/);
    const seq = [0, 2, 4, 1, 3];
    const vals = [110, 112, 150, 108, 111];
    seq.forEach((i, k) => expect(w.perform(`lug_fl_${i}`, 'torque', { input: vals[k] }).ok).toBe(true));
    expect(w.get('lug_fl_4')!.state.overTorque).toBe(true);
    const out = tireChange.outcome!(w)!;
    expect(out.quality).toBeLessThan(90);
    expect(out.details.join(' ')).toMatch(/exceso/);
  });
});
