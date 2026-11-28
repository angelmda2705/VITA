import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/core/scenes';
import { ActivityRuntime } from '../src/core/activities/ActivityRuntime';
import { scrambledEggs } from '../src/core/activities/scrambledEggs';
import { rateScrambledEggs } from '../src/core/library/kitchen';
import type { World } from '../src/core/sim/World';
import { ok, no } from './helpers';

function setup(mode: 'guided' | 'practice' | 'challenge' = 'guided') {
  const w = createWorld();
  const rt = new ActivityRuntime(scrambledEggs, w, mode);
  rt.start();
  return { w, rt };
}

function run(w: World, rt: ActivityRuntime, seconds: number, stirEvery = 0) {
  let acc = 0;
  for (let t = 0; t < seconds; t += 0.1) {
    w.tick(0.1);
    acc += 0.1;
    if (stirEvery && acc >= stirEvery) {
      acc = 0;
      ok(w, 'pan_1', 'stir');
    }
    rt.update();
  }
}

/** Corta una verdura completa (lavar → tabla → 3 cortes) y la deja en la mano. */
function prepVeg(w: World, id: string) {
  ok(w, id, 'pickup');
  ok(w, 'sink_1', 'wash_held');
  ok(w, 'board_1', 'place');
  w.equip('knife_1');
  ok(w, id, 'cut');
  ok(w, id, 'cut');
  ok(w, id, 'cut');
}

describe('Receta: huevos a la mexicana', () => {
  it('flujo completo correcto produce un platillo excelente y completa la misión', () => {
    const { w, rt } = setup('challenge');
    ok(w, 'sink_1', 'wash_hands');
    ok(w, 'fridge_1', 'open');
    ok(w, 'drawer_knives', 'open');
    ok(w, 'drawer_utensils', 'open');
    ok(w, 'knife_1', 'pickup');
    // Verduras: lavar, picar y dejarlas en la mano (el inventario admite varias).
    for (const v of ['tomato_1', 'onion_1', 'chile_1']) {
      prepVeg(w, v);
      ok(w, v, 'pickup');
    }
    // Huevos
    ok(w, 'egg_1', 'pickup');
    ok(w, 'bowl_1', 'crack');
    ok(w, 'egg_2', 'pickup');
    ok(w, 'bowl_1', 'crack');
    ok(w, 'pantry_1', 'open');
    ok(w, 'salt_1', 'pickup');
    ok(w, 'bowl_1', 'add_salt');
    ok(w, 'bowl_1', 'add_salt');
    ok(w, 'whisk_1', 'pickup');
    ok(w, 'bowl_1', 'beat');
    ok(w, 'bowl_1', 'beat');
    ok(w, 'bowl_1', 'beat');
    // Estufa
    ok(w, 'cabinet_1', 'open');
    ok(w, 'pan_1', 'pickup');
    ok(w, 'burner_1', 'place');
    ok(w, 'burner_1', 'heat_med');
    ok(w, 'spoon_1', 'pickup');
    ok(w, 'oil_1', 'measure');
    ok(w, 'pan_1', 'add_oil');
    run(w, rt, 14);
    expect(w.get('pan_1')!.state.heatState).toBe('caliente');
    ok(w, 'spatula_1', 'pickup');
    for (const v of ['tomato_1', 'onion_1', 'chile_1']) {
      w.equip(v);
      ok(w, 'pan_1', 'add_veg');
    }
    w.equip('spatula_1');
    ok(w, 'pan_1', 'stir');
    run(w, rt, 22, 6);
    expect(Number(w.get('pan_1')!.state.vegDone)).toBeGreaterThanOrEqual(0.8);
    ok(w, 'bowl_1', 'pickup');
    ok(w, 'pan_1', 'pour_eggs');
    w.equip('spatula_1');
    // Cocinar moviendo cada ~5 s hasta que el huevo esté casi en su punto.
    let guard = 0;
    while (Number(w.get('pan_1')!.state.eggDone) < 0.8 && guard++ < 400) {
      run(w, rt, 0.5);
      if (guard % 10 === 0) ok(w, 'pan_1', 'stir');
    }
    ok(w, 'pan_1', 'stir');
    ok(w, 'burner_1', 'heat_off');
    run(w, rt, 1);
    ok(w, 'sink_1', 'wash_hands');
    ok(w, 'pan_1', 'pickup');
    ok(w, 'plate_1', 'serve');
    const plate = w.get('plate_1')!;
    expect(plate.state.served).toBe(true);
    const rating = rateScrambledEggs(plate.state);
    expect(rating.safe).toBe(true);
    expect(rating.quality).toBeGreaterThanOrEqual(85);
    // Limpieza: la sartén debe enfriarse antes de lavarla.
    const hot = no(w, 'sink_1', 'wash_held', 'blocked');
    expect(hot.mistake?.type).toBe('safety');
    run(w, rt, 60);
    ok(w, 'sink_1', 'wash_held');
    w.equip('bowl_1');
    ok(w, 'sink_1', 'wash_held');
    w.equip('knife_1');
    ok(w, 'sink_1', 'wash_held');
    w.equip('whisk_1');
    ok(w, 'sink_1', 'wash_held');
    ok(w, 'sponge_1', 'pickup');
    // ¡La tabla aún tiene el chile? No: todas las verduras ya están en la sartén.
    ok(w, 'board_1', 'wipe');
    rt.update();
    expect(rt.status).toBe('complete');
    rt.answerQuiz(scrambledEggs.quiz.map((q) => q.answer));
    const ev = rt.evaluate();
    expect(ev.outcome!.quality).toBeGreaterThanOrEqual(85);
    expect(ev.passed).toBe(true);
    // El único error fue intentar lavar la sartén caliente.
    expect(ev.stats.mistakes).toBe(1);
  });

  it('no permite cortar sin cuchillo, ni sin lavar la verdura', () => {
    const { w } = setup();
    ok(w, 'sink_1', 'wash_hands');
    ok(w, 'fridge_1', 'open');
    ok(w, 'tomato_1', 'pickup');
    ok(w, 'board_1', 'place');
    const r1 = no(w, 'tomato_1', 'cut', 'blocked');
    expect(r1.mistake?.type).toBe('tool');
    ok(w, 'drawer_knives', 'open');
    ok(w, 'knife_1', 'pickup');
    const r2 = no(w, 'tomato_1', 'cut', 'blocked');
    expect(r2.mistake?.type).toBe('hygiene');
  });

  it('la higiene detiene la acción si no te lavaste las manos', () => {
    const { w } = setup();
    ok(w, 'fridge_1', 'open');
    ok(w, 'egg_1', 'pickup');
    const r = no(w, 'bowl_1', 'crack', 'guard');
    expect(r.mistake?.type).toBe('hygiene');
  });

  it('la sartén pasa por fría → calentándose → caliente → sobrecalentada y la misión se detiene', () => {
    const { w, rt } = setup();
    ok(w, 'cabinet_1', 'open');
    ok(w, 'pan_1', 'pickup');
    ok(w, 'burner_1', 'place');
    expect(w.get('pan_1')!.state.heatState).toBe('fría');
    ok(w, 'burner_1', 'heat_high');
    run(w, rt, 3);
    expect(w.get('pan_1')!.state.heatState).toBe('calentándose');
    run(w, rt, 8);
    expect(w.get('pan_1')!.state.heatState).toBe('caliente');
    run(w, rt, 20);
    expect(w.get('pan_1')!.state.heatState).toBe('sobrecalentada');
    expect(rt.status).toBe('halted');
    expect(rt.hazard?.id).toBe('overheat');
    ok(w, 'burner_1', 'heat_low');
    run(w, rt, 10);
    expect(rt.status).toBe('active');
    expect(rt.evaluate().stats.safety).toBeGreaterThan(0);
  });

  it('no deja encender una hornilla vacía durante la misión', () => {
    const { w } = setup();
    const r = no(w, 'burner_2', 'heat_med', 'guard');
    expect(r.mistake?.type).toBe('safety');
  });

  it('huevo sin mover a fuego alto se quema y la calificación lo refleja', () => {
    const { w, rt } = setup();
    ok(w, 'sink_1', 'wash_hands');
    ok(w, 'fridge_1', 'open');
    ok(w, 'egg_1', 'pickup');
    ok(w, 'bowl_1', 'crack');
    ok(w, 'egg_2', 'pickup');
    ok(w, 'bowl_1', 'crack');
    ok(w, 'cabinet_1', 'open');
    ok(w, 'pan_1', 'pickup');
    ok(w, 'burner_1', 'place');
    ok(w, 'burner_1', 'heat_high');
    run(w, rt, 10);
    ok(w, 'bowl_1', 'pickup');
    ok(w, 'pan_1', 'pour_eggs');
    run(w, rt, 60);
    ok(w, 'burner_1', 'heat_off');
    ok(w, 'sink_1', 'wash_hands');
    ok(w, 'pan_1', 'pickup');
    ok(w, 'plate_1', 'serve');
    const r = rateScrambledEggs(w.get('plate_1')!.state);
    expect(r.quality).toBeLessThan(40);
    expect(r.notes.join(' ')).toMatch(/quem/);
  });

  it('servir el huevo crudo se califica como no seguro', () => {
    const r = rateScrambledEggs({ eggs: 2, eggDone: 0.3, veg: 3, vegDone: 1, burnt: 0, salt: 1, oil: 15, beaten: 3 });
    expect(r.safe).toBe(false);
    expect(r.label).toBe('Platillo no seguro');
  });

  it('el calor residual sigue cocinando al retirar la sartén del fuego', () => {
    const { w, rt } = setup();
    ok(w, 'cabinet_1', 'open');
    ok(w, 'pan_1', 'pickup');
    ok(w, 'burner_1', 'place');
    ok(w, 'burner_1', 'heat_med');
    run(w, rt, 25);
    w.setState('pan_1', 'eggs', 2);
    w.setState('pan_1', 'oil', 15);
    ok(w, 'pan_1', 'pickup');
    ok(w, 'burner_1', 'heat_off');
    const before = Number(w.get('pan_1')!.state.eggDone);
    run(w, rt, 5);
    expect(Number(w.get('pan_1')!.state.eggDone)).toBeGreaterThan(before);
  });
});
