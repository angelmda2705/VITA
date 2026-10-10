import './ui/styles.css';
import { Game } from './game/Game';
import { UI } from './ui/UI';

/** Punto de entrada: comprueba WebGL, arranca el juego y muestra el menú principal. */
async function main() {
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const gl = canvas.getContext('webgl2');
  if (!gl) {
    document.body.innerHTML =
      '<div style="padding:32px;font-family:system-ui;color:#fff">VITA necesita un navegador con WebGL 2 (Chrome, Edge, Firefox o Safari recientes) y aceleración gráfica activada.</div>';
    return;
  }
  const loading = UI.loading();
  const game = new Game(canvas);
  const ui = new UI(game);
  await game.boot(ui, (p, m) => loading.set(p, m));
  loading.done();
  ui.showMenu();
  // Gancho de depuración para pruebas automatizadas (no expone credenciales).
  (window as unknown as { __VITA: Game }).__VITA = game;
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;bottom:0;left:0;right:0;color:#fff;background:#600;padding:12px;z-index:99;white-space:pre-wrap">Error al iniciar VITA: ${String(e?.message ?? e)}</pre>`);
});
