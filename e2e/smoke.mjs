/**
 * Prueba de humo E2E de VITA en Chromium (WebGL por software).
 * Verifica los criterios de aceptación: iniciar, entrar al mundo, mover, girar cámara,
 * interactuar, recoger y usar herramientas, entrar al taller, completar el cambio de llanta,
 * recibir retroalimentación ante errores, entrar a la cocina, preparar la receta, consultar
 * progreso, repetir misión, guardar y recuperar.
 *
 * Uso: npm run build && npm run e2e      (o BASE_URL=http://localhost:5173 node e2e/smoke.mjs)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { launch, sleep } from './browser.mjs';

const OUT = new URL('./out/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
let BASE = process.env.BASE_URL;
let server = null;
if (!BASE) {
  const port = 8800 + Math.floor(Math.random() * 100);
  server = spawn('node', ['server/server.mjs'], { env: { ...process.env, PORT: String(port), VITA_AI: '0' }, stdio: 'ignore' });
  BASE = `http://localhost:${port}`;
  await sleep(800);
}

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok, extra });
  console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ' — ' + extra : ''}`);
};

const { browser, page, errors } = await launch();
const g = (fn, arg) => page.evaluate(fn, arg);
const dbg = () => g(() => window.__VITA.debugInfo());
const shot = (n) => page.screenshot({ path: OUT + n + '.png' });

try {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#menu', { timeout: 120000 });
  check('1. La aplicación inicia y muestra el menú', true);
  await g(() => {
    localStorage.clear();
    const G = window.__VITA;
    G.settings.quality = 'low';
    G.applySettings();
  });
  await page.click('text=Explorar todos los oficios');
  await sleep(1500);
  let d = await dbg();
  check('2. Entra al mundo 3D', d.scene === 'ciudad', JSON.stringify(d.pos));

  // 3. Mover con WASD (teclas reales).
  const p0 = d.pos;
  await page.keyboard.down('KeyW');
  await sleep(2500);
  await page.keyboard.up('KeyW');
  d = await dbg();
  const moved = Math.hypot(d.pos[0] - p0[0], d.pos[2] - p0[2]);
  check('3. El personaje se mueve con WASD', moved > 0.3, `${moved.toFixed(2)} m`);

  // 4. Girar la cámara con el ratón (arrastre).
  const yaw0 = await g(() => window.__VITA.rig.yaw);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(800, 360, { steps: 8 });
  await page.mouse.up();
  await sleep(600);
  const yaw1 = await g(() => window.__VITA.rig.yaw);
  check('4. La cámara gira con el ratón', Math.abs(yaw1 - yaw0) > 0.05, `Δyaw=${(yaw1 - yaw0).toFixed(2)}`);

  // 5–6. Acercarse a la puerta del taller e interactuar con E.
  await g(() => {
    const G = window.__VITA;
    G.player.place(-24, 0, 7.6, 0);
    G.rig.yaw = Math.PI;
    G.rig.snap();
  });
  await sleep(1200);
  d = await dbg();
  check('5. Detecta el objeto cercano (puerta del taller)', d.target === 'door_taller', d.target);
  await page.keyboard.press('KeyE');
  await sleep(1200);
  const open = await g(() => window.__VITA.world.get('door_taller').state.open);
  check('6. Interactúa con E (abre la puerta)', open === true);
  await shot('e2e-01-door');
  await page.keyboard.press('KeyE');
  await page.waitForSelector('.backdrop .act-btn', { timeout: 10000 });
  const labels = await page.$$eval('.backdrop .act-btn', (els) => els.map((e) => e.textContent));
  const idx = labels.findIndex((l) => l.includes('Entrar'));
  await page.keyboard.press(`Digit${idx + 1}`);
  await page.waitForFunction(() => window.__VITA.area.id === 'taller', null, { timeout: 15000 });
  await sleep(800);
  check('8. Entra al taller por la puerta', true);
  await shot('e2e-02-taller');

  // Paneles con teclas.
  for (const [key, panel] of [
    ['KeyJ', 'missions'],
    ['KeyM', 'map'],
    ['KeyP', 'progress'],
    ['KeyK', 'atlas'],
    ['KeyN', 'generator'],
    ['KeyI', 'inventory'],
  ]) {
    await page.keyboard.press(key);
    await sleep(500);
    const cur = await g(() => window.__VITA.ui.panels.current);
    check(`Panel ${panel} abre con ${key}`, cur === panel);
    if (panel === 'map') await shot('e2e-03-map');
    if (panel === 'progress') await shot('e2e-04-progress');
    await page.keyboard.press('Escape');
    await sleep(300);
  }

  // Iniciar la misión desde Don Beto (diálogo real).
  await g(() => {
    const G = window.__VITA;
    G.player.place(0.6, 0, 2.6, Math.PI);
    G.rig.yaw = 0;
    G.rig.snap();
  });
  await sleep(1000);
  for (let i = 0; i < 8 && (await dbg()).target !== 'npc_beto'; i++) {
    await page.keyboard.press('Tab');
    await sleep(300);
  }
  await page.keyboard.press('KeyE');
  await page.waitForSelector('text=Cambiar una llanta ponchada', { timeout: 10000 });
  await shot('e2e-05-dialogo');
  await page.click('.card >> text=Práctica');
  await page.waitForFunction(() => window.__VITA.runtime?.def.id === 'cambio_llanta', null, { timeout: 10000 });
  check('Misión iniciada desde el instructor (modo práctica)', true);
  await sleep(600);

  /** Responde el cuestionario de comprobación con las respuestas correctas. */
  async function answerQuiz() {
    await page.waitForSelector('.quizq .opt', { timeout: 15000 });
    await sleep(300);
    const answers = await g(() => window.__VITA.runtime.def.quiz.map((q) => q.answer));
    const qs = await page.$$('.quizq');
    for (let i = 0; i < qs.length; i++) {
      const opts = await qs[i].$$('.opt');
      await opts[answers[i]].click();
    }
  }

  /**
   * Si la acción abrió un gesto medido, lo realiza con el ratón real: arrastre circular alrededor
   * del dial. En el apriete final suelta cuando la aguja está en la franja verde.
   */
  async function doGesture() {
    const open = await page.$('.gesture:not(.hidden)');
    if (!open) return false;
    const box = await page.$eval('.gesture-dial', (e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width * 0.37 };
    });
    const torque = await page.$eval('.gesture', (e) => e.classList.contains('torque'));
    const ccw = await page.$eval('.gesture-prompt', (e) => /antihorario/.test(e.textContent));
    const sign = ccw ? -1 : 1;
    let a = 0;
    await page.mouse.move(box.x + box.r, box.y);
    await page.mouse.down();
    for (let i = 0; i < 400; i++) {
      a += sign * 0.12;
      await page.mouse.move(box.x + Math.cos(a) * box.r, box.y + Math.sin(a) * box.r);
      if (torque) {
        const zone = await page.$eval('.gesture', (e) => e.dataset.zone).catch(() => null);
        if (zone === 'ok') {
          // Avanzar un poco más hacia el centro de la franja verde y soltar.
          for (let k = 0; k < 2; k++) {
            a += sign * 0.1;
            await page.mouse.move(box.x + Math.cos(a) * box.r, box.y + Math.sin(a) * box.r);
          }
          break;
        }
      } else if (!(await page.$('.gesture:not(.hidden)'))) break;
    }
    await page.mouse.up();
    await sleep(500);
    gestures++;
    return true;
  }
  let gestures = 0;

  // Helper: acercarse, apuntar con Tab, E y elegir la acción por su número.
  async function act(id, actionLabelPart, choiceLabelPart) {
    await g((id) => {
      const G = window.__VITA;
      const v = G.views.views.get(id);
      const p = v.focusPoint(new v.obj.position.constructor());
      // Pararse a ~0.9 m del objeto, del lado más cercano al jugador actual.
      const dx = G.player.pos.x - p.x;
      const dz = G.player.pos.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      let nx = p.x + (dx / l) * 0.9;
      let nz = p.z + (dz / l) * 0.9;
      G.player.place(nx, 0, nz, Math.atan2(p.x - nx, p.z - nz));
      G.rig.yaw = G.player.yaw + Math.PI;
      G.rig.snap();
      G.interaction.resetCycle();
    }, id);
    await sleep(500);
    for (let i = 0; i < 16 && (await dbg()).target !== id; i++) {
      await page.keyboard.press('Tab');
      await sleep(250);
    }
    const t = (await dbg()).target;
    if (t !== id) throw new Error(`No se pudo apuntar a ${id} (objetivo: ${t})`);
    await page.keyboard.press('KeyE');
    await sleep(500);
    const menu = await page.$('.backdrop .act-btn');
    if (menu) {
      const labels = await page.$$eval('.backdrop .act-btn', (els) => els.map((e) => e.textContent));
      const i = labels.findIndex((l) => l.includes(actionLabelPart));
      if (i < 0) throw new Error(`Acción "${actionLabelPart}" no está en el menú de ${id}: ${labels.join(' | ')}`);
      await page.keyboard.press(`Digit${i + 1}`);
      await sleep(500);
    }
    await doGesture();
    if (choiceLabelPart) {
      await page.waitForSelector('.backdrop .act-btn', { timeout: 20000 });
      const labels = await page.$$eval('.backdrop .act-btn', (els) => els.map((e) => e.textContent));
      const i = labels.findIndex((l) => l.includes(choiceLabelPart));
      await page.keyboard.press(`Digit${i + 1}`);
      await sleep(500);
    }
    await sleep(450);
  }

  // Error intencional: intentar retirar la rueda con birlos apretados → rechazo con explicación.
  await act('wheel_fl', 'Retirar la rueda');
  let mistakes = await g(() => window.__VITA.runtime.recentMistakes(3).map((m) => m.msg));
  check('10. Retroalimentación ante errores (rueda con birlos apretados)', mistakes.some((m) => /birlo/.test(m)), mistakes[0]);
  await shot('e2e-06-error');

  // Instructor: ¿por qué no puedo quitar la rueda?
  const ans = await g(() => window.__VITA.ask('¿Por qué no puedo quitar la rueda?'));
  check('Instructor explica con el estado real', /birlo/.test(ans.text), ans.text.slice(0, 90));

  await act('car_1', 'Examinar el automóvil');
  await act('wheel_fl', 'Examinar');
  await act('bay_1', 'Evaluar', 'bahía 1');
  await act('car_1', 'Poner freno');
  await act('car_1', 'intermitentes');
  await act('trunk_1', 'Abrir la cajuela');
  await act('chock_1', 'Tomar la calza');
  d = await dbg();
  check('7a. Recoge una herramienta (calza en la mano)', d.held === 'chock_1');
  await act('chock_rr', 'Calzar');
  await act('wheel_fl', 'Identificar', 'cinco birlos');
  await act('wrench_1', 'Tomar la llave');
  for (const i of [0, 2, 4, 1, 3]) await act(`lug_fl_${i}`, 'Aflojar');
  check('7b. Usa la herramienta (birlos aflojados)', (await g(() => [0, 1, 2, 3, 4].every((i) => window.__VITA.world.get('lug_fl_' + i).state.state === 'loose'))));
  await act('jack_1', 'Tomar el gato');
  await act('lp_ok', 'Colocar el gato');
  await act('jack_1', 'Subir');
  await act('jack_1', 'Subir');
  await shot('e2e-07-elevado');
  for (let i = 0; i < 5; i++) await act(`lug_fl_${i}`, 'Retirar');
  await act('wheel_fl', 'Retirar la rueda');
  await page.keyboard.press('KeyG'); // soltar la rueda
  await sleep(800);
  await act('gauge_1', 'Tomar el manómetro');
  await act('wheel_spare', 'Medir presión');
  await act('rack_1', 'Colgar');
  await act('wheel_spare', 'Tomar');
  await act('hub_fl', 'Montar');
  for (let i = 0; i < 5; i++) await act(`lug_fl_${i}`, 'Colocar');
  await act('jack_1', 'Bajar');
  await act('jack_1', 'Bajar');
  await g(() => window.__VITA.world.equip('wrench_1'));
  for (const i of [1, 3, 0, 2, 4]) await act(`lug_fl_${i}`, 'Apretar');
  await act('car_1', 'Inspección final');
  await act('trunk_1', 'Guardar');
  await act('jack_1', 'Tomar el gato');
  await act('trunk_1', 'Guardar');
  await act('wheel_fl', 'Tomar');
  await act('trunk_1', 'Guardar');
  await act('chock_1', 'Tomar la calza');
  await act('rack_1', 'Colgar');
  await act('trunk_1', 'Cerrar');
  const st = await g(() => ({ status: window.__VITA.runtime?.status, prog: window.__VITA.runtime?.progress() }));
  check('9. Completa el cambio de llanta', st.status === 'complete', JSON.stringify(st.prog));
  const torques = await g(() => window.__VITA.world.withTag('lug:fl').map((l) => Math.round(Number(l.state.torqueNm))));
  check('Gestos reales con el ratón (girar la llave, gato y par medido)', gestures >= 11 && torques.every((t) => t >= 100 && t <= 120), `${gestures} gestos · par: ${torques.join(', ')} N·m`);
  await answerQuiz();
  await shot('e2e-08-quiz');
  await page.click('text=Ver mi evaluación');
  await page.waitForSelector('text=Evaluación:', { timeout: 10000 });
  await shot('e2e-09-evaluacion');
  const att = await g(() => window.__VITA.profile.data.attempts.at(-1));
  check('Evaluación basada en acciones registradas', att && att.completed, `puntuación ${att?.score}, errores ${att?.mistakes}`);
  await page.click('text=Continuar');
  await sleep(500);

  // 14. Repetir misión.
  await g(() => window.__VITA.startActivity('cambio_llanta', 'challenge'));
  await sleep(1500);
  const rep = await g(() => ({ st: window.__VITA.runtime?.status, lug: window.__VITA.world.get('lug_fl_0').state.state, hub: window.__VITA.world.get('hub_fl').state.occupant }));
  check('14. Repetir misión restaura el escenario', rep.st === 'active' && rep.lug === 'tight' && rep.hub === 'wheel_fl', JSON.stringify(rep));
  await g(() => window.__VITA.abandonActivity());

  // 11–12. Cocina y receta.
  await g(() => window.__VITA.travel('ciudad', 'taller'));
  await sleep(1500);
  await g(() => window.__VITA.enterScene('cocina', undefined, undefined, true));
  await sleep(1000);
  check('11. Entra a la cocina', (await dbg()).scene === 'cocina');
  await g(() => window.__VITA.startActivity('huevos_mexicana', 'guided'));
  await sleep(800);
  await shot('e2e-10-cocina');
  const P = (id, a, c) => g(([id, a, c]) => window.__VITA.perform(id, a, c), [id, a, c]);
  const tick = (sec) => g((sec) => { const G = window.__VITA; for (let t = 0; t < sec; t += 0.1) { G.world.tick(0.1); G.runtime?.update(); } }, sec);
  await P('sink_1', 'wash_hands');
  await P('fridge_1', 'open');
  await P('drawer_knives', 'open');
  await P('drawer_utensils', 'open');
  await P('knife_1', 'pickup');
  for (const v of ['tomato_1', 'onion_1', 'chile_1']) {
    await P(v, 'pickup');
    await P('sink_1', 'wash_held');
    await P('board_1', 'place');
    await g(() => window.__VITA.world.equip('knife_1'));
    await P(v, 'cut');
    await P(v, 'cut');
    await P(v, 'cut');
    await P(v, 'pickup');
  }
  await P('egg_1', 'pickup');
  await P('bowl_1', 'crack');
  await P('egg_2', 'pickup');
  await P('bowl_1', 'crack');
  await P('pantry_1', 'open');
  await P('salt_1', 'pickup');
  await P('bowl_1', 'add_salt');
  await P('bowl_1', 'add_salt');
  await P('whisk_1', 'pickup');
  for (let i = 0; i < 3; i++) await P('bowl_1', 'beat');
  await P('cabinet_1', 'open');
  await P('pan_1', 'pickup');
  await P('burner_1', 'place');
  await P('burner_1', 'heat_med');
  await P('spoon_1', 'pickup');
  await P('oil_1', 'measure');
  await P('pan_1', 'add_oil');
  await tick(14);
  await P('spatula_1', 'pickup');
  for (const v of ['tomato_1', 'onion_1', 'chile_1']) {
    await g((v) => window.__VITA.world.equip(v), v);
    await P('pan_1', 'add_veg');
  }
  await g(() => window.__VITA.world.equip('spatula_1'));
  for (let k = 0; k < 4; k++) {
    await P('pan_1', 'stir');
    await tick(6);
  }
  await P('bowl_1', 'pickup');
  await P('pan_1', 'pour_eggs');
  await g(() => window.__VITA.world.equip('spatula_1'));
  for (let k = 0; k < 40; k++) {
    const done = await g(() => window.__VITA.world.get('pan_1').state.eggDone);
    if (done >= 0.82) break;
    await P('pan_1', 'stir');
    await tick(4);
  }
  await P('burner_1', 'heat_off');
  await shot('e2e-11-sarten');
  await P('sink_1', 'wash_hands');
  await P('pan_1', 'pickup');
  await P('plate_1', 'serve');
  const plate = await g(() => window.__VITA.world.get('plate_1').state);
  check('12. Prepara la receta (platillo servido según la simulación)', plate.served === true, plate.verdict);
  await tick(60);
  for (const it of ['pan_1', 'bowl_1', 'knife_1']) {
    await g((it) => window.__VITA.world.equip(it), it);
    await P('sink_1', 'wash_held');
  }
  await P('sponge_1', 'pickup');
  await P('board_1', 'wipe');
  await answerQuiz();
  await page.click('text=Ver mi evaluación');
  await page.waitForSelector('text=Evaluación:', { timeout: 10000 });
  await shot('e2e-12-eval-cocina');
  await page.click('text=Continuar');

  // 13. Consultar progreso.
  await page.keyboard.press('KeyP');
  await sleep(600);
  const prog = await page.textContent('.panel');
  check('13. Consulta su progreso', /Cambiar una llanta/.test(prog) && /Huevos/.test(prog));
  await shot('e2e-13-progreso');
  await page.keyboard.press('Escape');

  // 15. Guardar y recuperar.
  await g(() => window.__VITA.save());
  const before = await g(() => ({ attempts: window.__VITA.profile.data.attempts.length, scene: window.__VITA.area.id, served: window.__VITA.world.get('plate_1').state.served }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#menu', { timeout: 120000 });
  await page.click('text=Continuar');
  await sleep(1500);
  const after = await g(() => ({ attempts: window.__VITA.profile.data.attempts.length, scene: window.__VITA.area.id, served: window.__VITA.world.get('plate_1').state.served }));
  check('15. Guarda y recupera el avance tras recargar', JSON.stringify(before) === JSON.stringify(after), JSON.stringify(after));

  check('Sin errores de JavaScript en la página', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('Ejecución completa sin excepciones', false, String(e.message ?? e));
  await shot('e2e-error');
} finally {
  await browser.close();
  server?.kill();
}

const failed = results.filter((r) => !r.ok);
fs.writeFileSync(OUT + 'results.json', JSON.stringify(results, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones superadas.`);
process.exit(failed.length ? 1 : 0);
