// Recorre todas las escenas interiores: render sin errores y captura de pantalla.
import { launch, sleep } from './browser.mjs';
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = 'e2e/out/scene_';
const { browser, page, errors } = await launch();
const g = (fn, arg) => page.evaluate(fn, arg);
let fail = 0;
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
  for (const id of ['taller', 'casa', 'super', 'fabrica', 'auxilios', 'electronica', 'negocios']) {
    await g((s) => window.__VITA.enterScene(s, undefined, undefined, true), id);
    await sleep(1800);
    const d = await g(() => window.__VITA.debugInfo());
    const ok = d.scene === id;
    if (!ok) fail++;
    console.log(`${ok ? '✔' : '✘'} ${id}`, JSON.stringify({ fps: d.fps, calls: d.calls, tris: d.tris }));
    await page.screenshot({ path: OUT + id + '.png' });
  }
} catch (e) {
  console.error(e);
  fail++;
}
if (errors.length) console.log('ERRORES:', errors.slice(0, 10));
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
