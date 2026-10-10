import type { Game } from '../game/Game';
import { h } from './dom';

/** Controles táctiles: joystick de movimiento, zona de giro de cámara y botones de acción. */
export class TouchControls {
  constructor(host: HTMLElement, game: Game) {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch && matchMedia('(pointer: coarse)').matches) document.body.classList.add('is-touch');
    const knob = h('div', { class: 'knob' });
    const joy = h('div', { class: 'joy' }, knob);
    const look = h('div', { class: 'lookpad' });
    const btn = (label: string, fn: () => void) => h('button', { onpointerdown: (e: Event) => (e.preventDefault(), fn()) }, label);
    const btns = h(
      'div',
      { class: 'touch-btns' },
      btn('Usar', () => game.openActions()),
      btn('Saltar', () => game.input.press('jump')),
      btn('Cerca', () => game.toggleCloseUp()),
      btn('Correr', () => (game.input.touchRun = !game.input.touchRun)),
    );
    host.appendChild(h('div', { class: 'touch' }, look, joy, btns));

    let jid: number | null = null;
    const center = { x: 0, y: 0 };
    joy.addEventListener('pointerdown', (e) => {
      jid = e.pointerId;
      const r = joy.getBoundingClientRect();
      center.x = r.left + r.width / 2;
      center.y = r.top + r.height / 2;
      joy.setPointerCapture(e.pointerId);
    });
    joy.addEventListener('pointermove', (e) => {
      if (e.pointerId !== jid) return;
      let dx = (e.clientX - center.x) / 50;
      let dy = (e.clientY - center.y) / 50;
      const l = Math.hypot(dx, dy);
      if (l > 1) {
        dx /= l;
        dy /= l;
      }
      game.input.touchMove = { x: dx, y: -dy };
      knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
    });
    const end = () => {
      jid = null;
      game.input.touchMove = { x: 0, y: 0 };
      knob.style.transform = '';
    };
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);

    let lid: number | null = null;
    let last = { x: 0, y: 0 };
    look.addEventListener('pointerdown', (e) => {
      lid = e.pointerId;
      last = { x: e.clientX, y: e.clientY };
      look.setPointerCapture(e.pointerId);
    });
    look.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lid) return;
      game.input.mouseDX += (e.clientX - last.x) * 1.4;
      game.input.mouseDY += (e.clientY - last.y) * 1.4;
      last = { x: e.clientX, y: e.clientY };
    });
    look.addEventListener('pointerup', () => (lid = null));
  }
}
