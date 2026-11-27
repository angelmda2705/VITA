// Juega cada experiencia adicional en el navegador (acciones de la simulación vía el juego)
// y comprueba que la misión se completa y que la escena se ve. Las teclas reales se prueban en smoke.mjs.
import { launch, sleep } from './browser.mjs';
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = 'e2e/out/exp_';
const { browser, page, errors } = await launch();
const g = (fn, arg) => page.evaluate(fn, arg);
let fail = 0;

// [actividad, posición del jugador para la foto, pasos]; cada paso: [id, acción, opción] | ['equip', id] | ['drop'] | ['tick', s] | ['open', id]
const RUNS = [
  ['circuito_led', [0, 0, -2.3, Math.PI], [
    ['circuit_1', 'examine'], ['led_1', 'examine'], ['meter_1', 'pickup'], ['bat_1', 'measure_v'], ['circuit_1', 'calc', 'r470'],
    ['res_470', 'measure'], ['res_470', 'pickup'], ['bb_res', 'place'], ['led_1', 'pickup'], ['bb_led', 'place_led'],
    ['bat_1', 'pickup'], ['bb_bat', 'place'], ['sw_1', 'close'], ['circuit_1', 'measure_i'], ['shot'], ['sw_1', 'open']]],
  ['ensamble_motor', [4.2, 0, -2.6, Math.PI], [
    ['engine_1', 'examine'], ['tool_torque', 'pickup'], ['tool_ring', 'pickup'], ['tool_oilcan', 'pickup'], ['engine_1', 'lube'],
    ['p_crank', 'pickup'], ['engine_1', 'install_crank'], ['equip', 'tool_torque'], ['engine_1', 'torque_mains', 'center'],
    ...[1, 2, 3, 4].flatMap((i) => [[`p_piston_${i}`, 'pickup'], ['engine_1', 'install_piston']]),
    ['equip', 'tool_torque'], ['engine_1', 'torque_rods'], ['p_pan', 'pickup'], ['engine_1', 'install_oil_pan'], ['p_gasket', 'pickup'], ['engine_1', 'install_gasket'],
    ['p_head', 'pickup'], ['engine_1', 'install_head'], ['equip', 'tool_torque'], ['engine_1', 'torque_head', 'spiral'], ['p_cam', 'pickup'], ['engine_1', 'install_cam'],
    ['engine_1', 'align_timing', 'marks'], ['p_belt', 'pickup'], ['engine_1', 'install_belt'], ['equip', 'tool_torque'], ['engine_1', 'turn_by_hand'],
    ['p_plugs', 'pickup'], ['engine_1', 'install_plugs'], ['equip', 'tool_oilcan'], ['engine_1', 'fill_oil'], ['engine_1', 'start'], ['shot'], ['engine_1', 'explain_cycle', 'exp']]],
  ['ponchadura_bici', [2.6, 0, 2.6, 0], [
    ['bike_1', 'examine'], ['bike_1', 'open_brake'], ['bike_1', 'open_qr'], ['bike_wheel_r', 'remove'], ['drop'], ['tool_levers', 'pickup'], ['bike_wheel_r', 'lever_off'],
    ['bike_wheel_r', 'take_tube'], ['tool_pump', 'pickup'], ['bike_tube_1', 'inflate_bit'], ['equip', 'bike_tube_1'], ['tub_1', 'dunk'], ['tool_patch', 'pickup'],
    ['bike_tube_1', 'sand'], ['bike_tube_1', 'glue'], ['tick', 21], ['bike_tube_1', 'patch'], ['shot'], ['equip', 'bike_tube_1'], ['bike_wheel_r', 'insert_tube'], ['bike_wheel_r', 'seat_tire'],
    ['equip', 'tool_pump'], ['bike_wheel_r', 'pump'], ['bike_wheel_r', 'pump'], ['bike_wheel_r', 'pump'], ['bike_wheel_r', 'pickup'], ['bike_1', 'mount_wheel'],
    ['bike_1', 'close_qr'], ['bike_1', 'close_brake'], ['bike_1', 'spin']]],
  ['llave_gotea', [-3, 0, -2.4, Math.PI], [
    ['faucet_1', 'examine'], ['toolbox_1', 'open'], ['tool_screwdriver', 'pickup'], ['tool_perica', 'pickup'], ['washer_new', 'pickup'], ['valve_1', 'close'],
    ['faucet_1', 'open_tap'], ['equip', 'tool_screwdriver'], ['faucet_1', 'remove_handle'], ['equip', 'tool_perica'], ['faucet_1', 'remove_nut'], ['shot'], ['faucet_1', 'remove_washer'],
    ['equip', 'washer_new'], ['faucet_1', 'install_washer'], ['equip', 'tool_perica'], ['faucet_1', 'install_nut'], ['equip', 'tool_screwdriver'], ['faucet_1', 'install_handle'],
    ['valve_1', 'half'], ['faucet_1', 'test'], ['valve_1', 'open'], ['toolbox_1', 'store'], ['equip', 'tool_perica'], ['toolbox_1', 'store'], ['panel_1', 'examine'], ['panel_1', 'cut_circuit']]],
  ['compra_super', [-2, 0, 0, Math.PI], [
    ['list_1', 'examine'], ['pr_egg6', 'examine'], ['pr_egg12', 'examine'], ['pr_egg12', 'to_cart'], ['pr_tomato', 'to_cart'], ['pr_onion', 'to_cart'], ['pr_chile', 'to_cart'], ['pr_oil500', 'to_cart'],
    ['shot'], ['register_1', 'pay']]],
  ['control_calidad', [0.6, 0, 0.8, Math.PI], [
    ['ppe_1', 'wear'], ['flow_1', 'examine'], ['line_1', 'start'],
    ...['ok', 'fill', 'ok', 'cap', 'fill', 'label', 'ok', 'fill', 'cap', 'ok', 'fill', 'ok'].map((d, i) => [`bottle_${i}`, 'qc_' + d]),
    ['shot'], ['line_1', 'pareto', 'fill'], ['line_1', 'root_cause', 'nozzle'], ['line_1', 'restart'],
    ...['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'label', 'ok', 'ok', 'ok', 'ok', 'ok'].map((d, i) => [`bottle_${i}`, 'qc_' + d]), ['line_1', 'verify', 'yes']]],
  ['rcp_dea', [1.3, 0, 0.3, Math.PI * 0.8], [
    ['manikin_1', 'examine'], ['cord_1', 'unplug'], ['manikin_1', 'check_response'], ['manikin_1', 'call_911'], ['manikin_1', 'check_breathing'],
    ['manikin_1', 'place_hands', 'sternum'], ['manikin_1', 'set_rhythm', 'ok'], ['manikin_1', 'compress'], ['aed_cab_1', 'open'], ['aed_1', 'pickup'], ['manikin_1', 'place_aed'],
    ['aed_1', 'power'], ['aed_1', 'pads', 'ok'], ['aed_1', 'analyze'], ['shot'], ['aed_1', 'shock', 'clear'], ['manikin_1', 'compress'], ['manikin_1', 'handover', 'report']]],
  ['cotizar_servicio', [0.8, 0, 0.6, Math.PI], [
    ['client_1', 'interview', 'open'], ['report_1', 'read'], ['desk_1', 'cost', 'ok'], ['desk_1', 'price', 'ok'], ['client_1', 'explain', 'evidence'], ['client_1', 'present'],
    ['client_1', 'negotiate', 'fair'], ['shot'], ['desk_1', 'order'], ['desk_1', 'ledger', 'ok']]],
];

try {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#menu', { timeout: 120000 });
  await g(() => {
    localStorage.clear();
    window.__VITA.settings.quality = 'low';
    window.__VITA.applySettings();
  });
  await page.click('text=Explorar todos los oficios');
  await sleep(1500);
  for (const [id, pos, steps] of RUNS) {
    await g((a) => window.__VITA.startActivity(a, 'guided'), id);
    await page.waitForFunction((a) => window.__VITA.runtime?.def.id === a && window.__VITA.area.id === window.__VITA.runtime.def.scene, id, { timeout: 15000 });
    await sleep(900);
    await g((p) => window.__VITA.player.place(p[0], p[1], p[2], p[3]), pos);
    let bad = '';
    for (const s of steps) {
      if (s[0] === 'shot') {
        await sleep(1200);
        await page.screenshot({ path: OUT + id + '.png' });
        continue;
      }
      const r = await g((st) => {
        const G = window.__VITA;
        if (st[0] === 'equip') return { ok: G.world.equip(st[1]), message: 'equip ' + st[1] };
        if (st[0] === 'drop') return { ok: !!G.world.drop(G.area.id, [G.player.pos.x, 0, G.player.pos.z - 0.8]), message: 'drop' };
        if (st[0] === 'tick') return (G.world.tick(st[1]), { ok: true });
        G.ui.closeDialog?.();
        return G.perform(st[0], st[1], st[2]);
      }, s);
      if (!r.ok) {
        bad = `${s.join('.')}: ${r.message}`;
        break;
      }
      await sleep(60);
    }
    await sleep(400);
    const st = await g(() => {
      const G = window.__VITA;
      G.ui.closeDialog?.();
      return { status: G.runtime?.status, prog: G.runtime?.progress() };
    });
    const ok = !bad && st.status === 'complete';
    if (!ok) fail++;
    console.log(`${ok ? '✔' : '✘'} ${id}`, JSON.stringify(st), bad);
  }
} catch (e) {
  console.error(e);
  fail++;
}
if (errors.length) console.log('ERRORES:', errors.slice(0, 10));
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
