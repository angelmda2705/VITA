export type ActionName =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'run'
  | 'jump'
  | 'interact'
  | 'drop'
  | 'view'
  | 'focus'
  | 'next'
  | 'whatIs'
  | 'inventory'
  | 'missions'
  | 'map'
  | 'progress'
  | 'instructor'
  | 'atlas'
  | 'generator';

export const DEFAULT_BINDINGS: Record<ActionName, string> = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  run: 'ShiftLeft',
  jump: 'Space',
  interact: 'KeyE',
  drop: 'KeyG',
  view: 'KeyV',
  focus: 'KeyF',
  next: 'Tab',
  whatIs: 'KeyQ',
  inventory: 'KeyI',
  missions: 'KeyJ',
  map: 'KeyM',
  progress: 'KeyP',
  instructor: 'KeyH',
  atlas: 'KeyK',
  generator: 'KeyN',
};

export const ACTION_LABEL: Record<ActionName, string> = {
  forward: 'Avanzar',
  back: 'Retroceder',
  left: 'Izquierda',
  right: 'Derecha',
  run: 'Correr',
  jump: 'Saltar',
  interact: 'Interactuar',
  drop: 'Soltar objeto',
  view: 'Cambiar cámara (1ª / 3ª persona)',
  focus: 'Vista cercana',
  next: 'Siguiente objeto',
  whatIs: '¿Qué es esto?',
  inventory: 'Inventario',
  missions: 'Misiones',
  map: 'Mapa',
  progress: 'Progreso',
  instructor: 'Instructor',
  atlas: 'Atlas del Saber',
  generator: 'Generador de misiones',
};

export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = { ShiftLeft: 'Shift', ShiftRight: 'Shift', Space: 'Espacio', Tab: 'Tab', Escape: 'Esc', ControlLeft: 'Ctrl', AltLeft: 'Alt', Enter: 'Enter' };
  return map[code] ?? code;
}

/**
 * Entrada unificada: teclado, ratón (arrastre o puntero bloqueado) y controles táctiles.
 * Las teclas son configurables desde Ajustes.
 */
export class Input {
  bindings: Record<ActionName, string> = { ...DEFAULT_BINDINGS };
  private down = new Set<string>();
  private pressed = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  wheel = 0;
  private dragging = false;
  /** Joystick táctil (−1..1). */
  touchMove = { x: 0, y: 0 };
  touchLook = { x: 0, y: 0 };
  touchRun = false;
  /** Cuando la interfaz tiene el foco (escribir en el chat, menús), el juego ignora teclas. */
  uiCapture = false;
  enabled = true;
  sensitivity = 1;
  invertY = false;
  onKey: ((code: string, e: KeyboardEvent) => void) | null = null;

  constructor(private el: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Tab') e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      this.onKey?.(e.code, e);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    el.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) this.dragging = true;
    });
    window.addEventListener('mouseup', () => (this.dragging = false));
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === el || this.dragging) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    });
    el.addEventListener('wheel', (e) => {
      this.wheel += Math.sign(e.deltaY);
    }, { passive: true });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  is(a: ActionName): boolean {
    return this.enabled && !this.uiCapture && this.down.has(this.bindings[a]);
  }

  /** Verdadero solo en el cuadro en que se presionó. */
  hit(a: ActionName): boolean {
    return this.enabled && !this.uiCapture && this.pressed.has(this.bindings[a]);
  }

  hitCode(code: string): boolean {
    return this.enabled && !this.uiCapture && this.pressed.has(code);
  }

  /** Simula una pulsación (botones táctiles y pruebas automatizadas). */
  press(a: ActionName): void {
    this.pressed.add(this.bindings[a]);
  }

  endFrame(): void {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }

  moveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.is('forward')) y += 1;
    if (this.is('back')) y -= 1;
    if (this.is('left')) x -= 1;
    if (this.is('right')) x += 1;
    if (!this.uiCapture) {
      x += this.touchMove.x;
      y += this.touchMove.y;
    }
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    return { x, y };
  }

  lockPointer(): void {
    if (document.pointerLockElement !== this.el) this.el.requestPointerLock?.();
  }

  unlockPointer(): void {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
}
