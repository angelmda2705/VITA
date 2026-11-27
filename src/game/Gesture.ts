/**
 * Gestos medidos: el usuario realiza la acción con el ratón, el dedo o el teclado en lugar
 * de elegirla en un menú. Se arrastra en círculo alrededor de la pieza (como girar la llave
 * de verdad) y la interfaz entrega a la simulación lo medido: grados girados o par en N·m.
 */
import type { GestureDef } from '../core/sim/types';

export interface GestureResult {
  /** Grados (rotate/crank) o N·m (torque). */
  value: number;
}

const SVGNS = 'http://www.w3.org/2000/svg';
const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

/** Arco SVG de a0 a a1 (radianes, 0 = derecha, sentido horario en pantalla). */
function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r];
  const p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
  return `M ${p0[0]} ${p0[1]} A ${r} ${r} 0 ${large} ${sweep} ${p1[0]} ${p1[1]}`;
}

export class GestureController {
  active = false;
  private root: HTMLDivElement;
  private svg: SVGSVGElement;
  private progressArc: SVGPathElement;
  private handle: SVGCircleElement;
  private needle: SVGLineElement;
  private gaugeGroup: SVGGElement;
  private readout: HTMLDivElement;
  private prompt: HTMLDivElement;
  private def: GestureDef | null = null;
  private onDone: ((r: GestureResult) => void) | null = null;
  private onCancel: (() => void) | null = null;
  private lastAngle: number | null = null;
  private progress = 0; // grados en el sentido pedido
  private dragging = false;
  private keyHeld = false;
  /** Llamado en cada paso para animar la pieza 3D y el sonido (grados acumulados). */
  onTurn: ((deg: number, def: GestureDef) => void) | null = null;
  private readonly R = 120;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'gesture hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Gesto de la herramienta');
    this.prompt = document.createElement('div');
    this.prompt.className = 'gesture-prompt';
    this.svg = el('svg', { viewBox: '0 0 320 320', class: 'gesture-dial' }) as SVGSVGElement;
    this.svg.appendChild(el('circle', { cx: 160, cy: 160, r: this.R, class: 'g-track' }));
    this.progressArc = el('path', { class: 'g-progress', d: '' }) as SVGPathElement;
    this.svg.appendChild(this.progressArc);
    this.gaugeGroup = el('g', { class: 'g-gauge' }) as SVGGElement;
    this.svg.appendChild(this.gaugeGroup);
    this.needle = el('line', { x1: 160, y1: 160, x2: 160, y2: 90, class: 'g-needle' }) as SVGLineElement;
    this.svg.appendChild(this.needle);
    this.svg.appendChild(el('circle', { cx: 160, cy: 160, r: 9, class: 'g-hub' }));
    this.handle = el('circle', { cx: 160 + this.R, cy: 160, r: 16, class: 'g-handle' }) as SVGCircleElement;
    this.svg.appendChild(this.handle);
    this.readout = document.createElement('div');
    this.readout.className = 'gesture-readout';
    const hint = document.createElement('div');
    hint.className = 'gesture-hint';
    hint.textContent = 'Arrastra en círculo · o mantén Espacio · Esc para cancelar';
    this.root.append(this.prompt, this.svg, this.readout, hint);
    parent.appendChild(this.root);

    this.svg.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      this.dragging = true;
      this.lastAngle = this.angleOf(e);
      this.svg.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    this.svg.addEventListener('pointermove', (e) => {
      if (!this.active || !this.dragging) return;
      const a = this.angleOf(e);
      if (this.lastAngle !== null) {
        let d = a - this.lastAngle;
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        this.advance(((this.def!.dir === 'cw' ? d : -d) * 180) / Math.PI);
      }
      this.lastAngle = a;
    });
    const release = () => {
      if (!this.active || !this.dragging) return;
      this.dragging = false;
      this.lastAngle = null;
      if (this.def?.kind === 'torque' && this.torque() > 0) this.finish();
    };
    this.svg.addEventListener('pointerup', release);
    this.svg.addEventListener('pointercancel', release);
  }

  /** Inicia un gesto. */
  start(def: GestureDef, onDone: (r: GestureResult) => void, onCancel: () => void): void {
    this.def = def;
    this.onDone = onDone;
    this.onCancel = onCancel;
    this.progress = 0;
    this.active = true;
    this.root.classList.remove('hidden');
    document.body.classList.add('gesturing');
    this.root.classList.toggle('torque', def.kind === 'torque');
    this.prompt.textContent = def.prompt;
    this.buildGauge();
    this.render();
  }

  cancel(): void {
    if (!this.active) return;
    this.close();
    this.onCancel?.();
  }

  /** Teclado (accesibilidad): mantener Espacio gira a velocidad constante. */
  key(down: boolean, code: string, dt = 0): boolean {
    if (!this.active) return false;
    if (code === 'Escape' && down) {
      this.cancel();
      return true;
    }
    if (code !== 'Space') return code !== 'KeyE';
    if (down) {
      this.keyHeld = true;
      this.advance(dt * 140);
    } else if (this.keyHeld) {
      this.keyHeld = false;
      if (this.def?.kind === 'torque' && this.torque() > 0) this.finish();
    }
    return true;
  }

  /** Avance continuo mientras se mantiene la tecla. */
  update(dt: number): void {
    if (this.active && this.keyHeld) this.advance(dt * 140);
  }

  private angleOf(e: PointerEvent): number {
    const r = this.svg.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
  }

  private torque(): number {
    const d = this.def!;
    const seat = 25; // grados para asentar antes de que el par suba
    return Math.max(0, (this.progress - seat) * (d.rate ?? 1.2));
  }

  private advance(deg: number): void {
    const d = this.def;
    if (!d) return;
    // No se puede "desgirar" por debajo de cero.
    this.progress = Math.max(0, this.progress + deg);
    this.onTurn?.(this.progress, d);
    if (d.kind === 'torque') {
      // Más allá del máximo del medidor el gesto termina solo (la llave "truena").
      if (this.torque() >= (d.max ?? 180)) this.finish();
    } else if (this.progress >= (d.turns ?? 1) * 360) this.finish();
    this.render();
  }

  private finish(): void {
    const d = this.def!;
    const value = d.kind === 'torque' ? Math.min(this.torque(), d.max ?? 180) : this.progress;
    this.close();
    this.onDone?.({ value });
  }

  private close(): void {
    this.active = false;
    this.dragging = false;
    this.keyHeld = false;
    this.root.classList.add('hidden');
    document.body.classList.remove('gesturing');
  }

  private buildGauge(): void {
    this.gaugeGroup.replaceChildren();
    const d = this.def!;
    this.needle.style.display = d.kind === 'torque' ? '' : 'none';
    if (d.kind !== 'torque') return;
    const max = d.max ?? 180;
    const [lo, hi] = d.target ?? [100, 120];
    // Medidor de 240°: de 150° a 390° (pantalla, horario).
    const a = (v: number) => ((150 + (v / max) * 240) * Math.PI) / 180;
    this.gaugeGroup.appendChild(el('path', { d: arcPath(160, 160, 78, a(0), a(max)), class: 'g-scale' }));
    this.gaugeGroup.appendChild(el('path', { d: arcPath(160, 160, 78, a(lo), a(hi)), class: 'g-band' }));
    for (let v = 0; v <= max; v += 20) {
      const t = a(v);
      this.gaugeGroup.appendChild(el('line', { x1: 160 + Math.cos(t) * 68, y1: 160 + Math.sin(t) * 68, x2: 160 + Math.cos(t) * 74, y2: 160 + Math.sin(t) * 74, class: 'g-tick' }));
      if (v % 40 === 0) {
        const tx = el('text', { x: 160 + Math.cos(t) * 54, y: 164 + Math.sin(t) * 54, class: 'g-label' });
        tx.textContent = String(v);
        this.gaugeGroup.appendChild(tx);
      }
    }
  }

  private render(): void {
    const d = this.def!;
    // Manija: sigue el giro acumulado.
    const sign = d.dir === 'cw' ? 1 : -1;
    const hAng = (sign * this.progress * Math.PI) / 180;
    this.handle.setAttribute('cx', String(160 + Math.cos(hAng) * this.R));
    this.handle.setAttribute('cy', String(160 + Math.sin(hAng) * this.R));
    if (d.kind === 'torque') {
      const t = this.torque();
      const max = d.max ?? 180;
      const [lo, hi] = d.target ?? [100, 120];
      const a = ((150 + (Math.min(t, max) / max) * 240) * Math.PI) / 180;
      this.needle.setAttribute('x2', String(160 + Math.cos(a) * 72));
      this.needle.setAttribute('y2', String(160 + Math.sin(a) * 72));
      const zone = t < lo ? 'low' : t <= hi ? 'ok' : 'high';
      this.root.dataset.zone = zone;
      this.readout.innerHTML = `<b>${Math.round(t)}</b> N·m <span>${zone === 'low' ? 'aún bajo' : zone === 'ok' ? '¡suelta ahora!' : 'demasiado'}</span>`;
      this.progressArc.setAttribute('d', '');
    } else {
      const total = (d.turns ?? 1) * 360;
      const frac = Math.min(1, this.progress / total);
      this.progressArc.setAttribute('d', frac > 0.001 ? arcPath(160, 160, this.R, 0, sign * Math.min(frac * Math.PI * 2, Math.PI * 1.999)) : '');
      this.readout.innerHTML = `<b>${Math.round(frac * 100)}%</b> <span>${d.kind === 'crank' ? `${(this.progress / 360).toFixed(1)} de ${d.turns} vueltas` : `${Math.round(this.progress)}° de ${Math.round(total)}°`}</span>`;
      delete this.root.dataset.zone;
    }
  }
}
