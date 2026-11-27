import type { ActivityDef, Evaluation, Mode } from '../core/activities/types';
import { MODE_LABEL } from '../core/activities/types';
import { RECIPE_HUEVOS } from '../core/activities/scrambledEggs';
import { entry } from '../core/knowledge';
import type { AvailableAction, ChoiceDef } from '../core/sim/types';
import { GEO_LABEL, type Zone } from '../core/world/cityLayout';
import { SCENE_NAMES } from '../core/instructor/context';
import type { Game } from '../game/Game';
import { keyLabel } from '../game/Input';
import { clear, fmtHour, h, iconFor, rich } from './dom';
import { PERSONAS } from './personas';
import { Panels } from './panels';
import { Minimap } from './minimap';
import { TouchControls } from './touch';

type ToastKind = 'info' | 'success' | 'warn' | 'danger';

/** Interfaz de usuario: HUD, diálogos y paneles. Solo muestra datos; las reglas viven en el núcleo. */
export class UI {
  readonly root: HTMLElement;
  private hud: HTMLElement;
  private locEl!: HTMLElement;
  private timeEl!: HTMLElement;
  private objEl!: HTMLElement;
  private promptEl!: HTMLElement;
  private hotbarEl!: HTMLElement;
  private toastsEl!: HTMLElement;
  private haltEl!: HTMLElement;
  private closeUpEl!: HTMLElement;
  private crossEl!: HTMLElement;
  private fadeEl!: HTMLElement;
  private layer!: HTMLElement;
  private dialog: HTMLElement | null = null;
  private dialogClose: (() => void) | null = null;
  readonly panels: Panels;
  private minimap!: Minimap;
  private lastPromptKey = '';
  private lastHotbarKey = '';
  private objDirty = true;
  touch!: TouchControls;

  constructor(readonly game: Game) {
    this.root = document.getElementById('ui')!;
    this.hud = h('div', { class: 'hud', style: { display: 'none' } });
    this.root.appendChild(this.hud);
    this.buildHud();
    this.panels = new Panels(this, game);
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  // ───────────────────────── carga y menú ─────────────────────────

  static loading(): { set: (p: number, msg: string) => void; done: () => void } {
    const bar = h('div');
    const msg = h('div', { class: 'muted' }, 'Cargando…');
    const el = h('div', { id: 'loading' }, h('div', { class: 'logo' }, 'VITA'), h('div', { class: 'muted' }, 'Virtual Interactive Training Atlas'), h('div', { class: 'bar' }, bar), msg);
    document.body.appendChild(el);
    return {
      set: (p, m) => {
        bar.style.width = `${Math.round(p * 100)}%`;
        msg.textContent = m;
      },
      done: () => el.remove(),
    };
  }

  showMenu(): void {
    this.game.setPaused(true);
    this.game.menuCam = true;
    this.hud.style.display = 'none';
    const hasSave = this.game.hasSave();
    const isTouch = document.body.classList.contains('is-touch');
    const go = (fn: () => void | Promise<void>) => async () => {
      this.game.audio.init();
      menu.remove();
      await fn();
      this.enterGame();
    };
    const feature = (icon: string, title: string, text: string) => h('li', null, h('span', { class: 'hf-icon', 'aria-hidden': 'true' }, icon), h('div', null, h('b', null, title), h('span', null, text)));
    const menu = h(
      'div',
      { id: 'menu', class: 'hero' },
      h(
        'div',
        { class: 'hero-card interactive' },
        h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }, 'VITA'), h('span', { class: 'brand-sub' }, 'Virtual Interactive Training Atlas')),
        h('h1', { class: 'hero-title' }, 'Aprende un oficio ', h('em', null, 'con tus manos'), '.'),
        h(
          'p',
          { class: 'hero-lead' },
          'Un simulador de oficios en 3D: practicas en un taller realista, giras la llave de verdad y el sistema mide tu habilidad, no solo si seguiste los pasos.',
        ),
        h(
          'div',
          { class: 'hero-actions' },
          h(
            'button',
            {
              class: 'btn primary hero-cta',
              onclick: go(() => {
                if (hasSave && !confirm('¿Empezar de nuevo? Se reemplazará el progreso guardado.')) return;
                this.game.startFlagship();
                this.showOnboarding(() => this.game.startActivity('cambio_llanta', 'guided'));
              }),
            },
            h('span', null, '▶  Empezar: Cambiar una llanta'),
            h('small', null, 'Práctica guiada · 12 min'),
          ),
          hasSave &&
            h(
              'button',
              {
                class: 'btn',
                onclick: go(async () => {
                  if (!(await this.game.continueGame())) this.game.startNew();
                }),
              },
              '⟲  Continuar donde lo dejé',
            ),
          h(
            'button',
            {
              class: 'btn ghost',
              onclick: go(() => {
                if (hasSave && !confirm('¿Empezar una partida nueva? Se reemplazará el progreso guardado.')) return;
                this.game.startNew();
              }),
            },
            '🗺  Explorar todos los oficios (10 prácticas)',
          ),
        ),
        h(
          'ul',
          { class: 'hero-features' },
          feature('🔧', 'Gestos medidos', 'Giras la llave en círculo y un medidor registra el par real que aplicaste.'),
          feature('🎓', 'Instructor que ve lo que haces', 'Explica cada error con el estado real del vehículo y las herramientas.'),
          feature('📊', 'Evaluación de habilidad', 'Seguridad, orden, precisión y comprensión; el dominio se demuestra en modo desafío.'),
        ),
        h(
          'div',
          { class: 'hero-foot' },
          h('button', { class: 'link', onclick: () => this.panels.open('settings') }, 'Ajustes y accesibilidad'),
          h('button', { class: 'link', onclick: () => this.panels.open('help') }, 'Controles'),
          h('button', { class: 'link', onclick: () => this.panels.open('about') }, 'Acerca de VITA y sus límites'),
        ),
        h(
          'div',
          { class: 'notice' },
          isTouch ? 'Versión táctil en desarrollo: para la mejor experiencia usa una computadora. ' : '',
          this.game.ai.available ? `Instructor con IA activo (${this.game.ai.model}). ` : 'Instructor local (sin IA configurada). ',
          'Herramienta educativa: no sustituye la capacitación práctica supervisada.',
        ),
      ),
    );
    this.root.appendChild(menu);
  }

  /** Introducción breve antes de la primera práctica: tres ideas y a trabajar. */
  showOnboarding(onDone: () => void): void {
    const step = (n: string, title: string, text: string) => h('div', { class: 'ob-step' }, h('div', { class: 'ob-n' }, n), h('b', null, title), h('p', null, text));
    const body = h(
      'div',
      { class: 'onboarding' },
      h('p', { class: 'muted' }, 'El VITA-1 tiene una llanta ponchada. Don Beto, el instructor, te guiará paso a paso. Así se trabaja aquí:'),
      h(
        'div',
        { class: 'ob-steps' },
        step('1', 'Muévete y observa', 'W A S D para caminar y el ratón para mirar. Acércate a lo que quieras usar.'),
        step('2', 'Interactúa', 'Pulsa E sobre un objeto para ver sus acciones. Q te explica qué es; F te acerca para trabajo de precisión.'),
        step('3', 'Usa tus manos', 'Con la llave y el gato aparece un dial: arrastra en círculo para girar. En el apriete final suelta en la franja verde.'),
      ),
    );
    this.openDialog(
      this.panel('Antes de empezar', body, [
        h(
          'button',
          {
            class: 'btn primary',
            onclick: () => {
              this.closeDialog();
              onDone();
            },
          },
          'Comenzar la práctica',
        ),
      ]),
      undefined,
      false,
    );
  }

  enterGame(): void {
    this.hud.style.display = '';
    this.refreshHud();
    this.refreshObjectives();
  }

  // ───────────────────────── HUD ─────────────────────────

  private buildHud(): void {
    this.locEl = h('span');
    this.timeEl = h('span', { class: 'time' });
    const aiBadge = h('span', { class: 'ai-badge local' }, 'Local');
    this.objEl = h('div', { class: 'objectives', style: { display: 'none' } });
    const tl = h('div', { class: 'hud-top-left' }, h('div', { class: 'loc-chip' }, h('span', null, '📍'), this.locEl, this.timeEl, aiBadge), this.objEl);
    this.hud.appendChild(tl);
    setInterval(() => {
      const ai = this.game.ai.active;
      aiBadge.textContent = ai ? 'IA' : 'Local';
      aiBadge.className = 'ai-badge' + (ai ? '' : ' local');
      aiBadge.title = ai ? `Instructor con IA (${this.game.ai.model})` : 'Instructor local basado en reglas';
    }, 2000);

    const mm = h('div', { class: 'minimap interactive', title: 'Mapa (M)', onclick: () => this.toggle('map') });
    this.hud.appendChild(mm);
    this.minimap = new Minimap(mm);

    const btn = (icon: string, label: string, action: string, panel: string) =>
      h('button', { class: 'icon-btn interactive', onclick: () => this.toggle(panel), title: label }, h('span', null, icon), h('span', { class: 'lbl' }, label), h('span', { class: 'kbd', 'data-action': action }, ''));
    this.hud.appendChild(
      h(
        'div',
        { class: 'topbar-right' },
        btn('🎓', 'Instructor', 'instructor', 'instructor'),
        btn('🎯', 'Misiones', 'missions', 'missions'),
        btn('🗺️', 'Mapa', 'map', 'map'),
        btn('📈', 'Progreso', 'progress', 'progress'),
        btn('📚', 'Atlas', 'atlas', 'atlas'),
        btn('✨', 'Generador', 'generator', 'generator'),
        btn('🎒', 'Inventario', 'inventory', 'inventory'),
        h('button', { class: 'icon-btn interactive', onclick: () => this.toggle('pause') }, h('span', null, '⏸'), h('span', { class: 'lbl' }, 'Pausa'), h('span', { class: 'kbd' }, 'Esc')),
      ),
    );
    this.toastsEl = h('div', { class: 'toasts' });
    this.haltEl = h('div', { class: 'halt', style: { display: 'none' } });
    this.promptEl = h('div', { class: 'prompt', style: { display: 'none' } });
    this.hotbarEl = h('div', { class: 'hotbar' });
    this.closeUpEl = h('div', { class: 'closeup-hint', style: { display: 'none' } }, 'Vista cercana: apunta con el ratón y haz clic (o E) · F para salir');
    this.crossEl = h('div', { class: 'crosshair', style: { display: 'none' } });
    this.fadeEl = h('div', { class: 'fade' });
    this.layer = h('div', { class: 'layer' });
    this.hud.append(this.toastsEl, this.haltEl, this.promptEl, this.hotbarEl, this.closeUpEl, this.crossEl);
    this.root.append(this.layer, this.fadeEl);
    this.touch = new TouchControls(this.hud, this.game);
    this.updateKeyLabels();
  }

  updateKeyLabels(): void {
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-action]')) {
      const a = el.dataset.action as keyof Game['settings']['bindings'];
      el.textContent = keyLabel(this.game.settings.bindings[a]);
    }
  }

  setLocation(scene: string): void {
    this.locEl.textContent = SCENE_NAMES[scene] ?? scene;
    this.minimap.setScene(scene);
  }

  toast(text: string, kind: ToastKind = 'info', ms = 4200): void {
    const t = h('div', { class: `toast ${kind}`, role: 'status' }, rich(text));
    this.toastsEl.appendChild(t);
    while (this.toastsEl.children.length > 4) this.toastsEl.firstChild?.remove();
    setTimeout(() => t.remove(), ms);
  }

  fade(on: boolean, cb: () => void): void {
    this.fadeEl.classList.toggle('on', on);
    setTimeout(cb, this.game.settings.reduceMotion ? 30 : 360);
  }

  setCloseUp(on: boolean): void {
    this.closeUpEl.style.display = on ? '' : 'none';
  }

  flashHalt(msg: string): void {
    this.haltEl.textContent = '⛔ ' + msg;
    this.haltEl.style.display = '';
    this.objDirty = true;
  }

  /** Se llama en cada cuadro. Actualiza solo lo que cambió. */
  update(_dt: number): void {
    const g = this.game;
    this.timeEl.textContent = fmtHour(g.hour);
    this.crossEl.style.display = g.rig.mode === 'first' && !g.closeUp ? '' : 'none';
    this.minimap.draw(g.player.pos.x, g.player.pos.z, g.player.yaw, g.rig.yaw);
    const rt = g.runtime;
    if (rt && rt.status === 'halted' && rt.hazard) {
      if (this.haltEl.style.display === 'none') this.flashHalt(rt.hazard.message);
    } else if (this.haltEl.style.display !== 'none' && (!rt || rt.status !== 'halted')) {
      setTimeout(() => {
        if (!g.runtime || g.runtime.status !== 'halted') this.haltEl.style.display = 'none';
      }, 2500);
    }
    this.renderPrompt();
    this.renderHotbar();
    if (this.objDirty) this.renderObjectives();
  }

  private renderPrompt(): void {
    const g = this.game;
    const t = g.interaction?.target;
    const n = g.interaction?.candidates.length ?? 0;
    if (!t || this.dialog || this.panels.current) {
      if (this.promptEl.style.display !== 'none') this.promptEl.style.display = 'none';
      this.lastPromptKey = '';
      return;
    }
    const acts = t.actions;
    const status = g.statusOf(t.inst.id);
    const key = t.inst.id + '|' + acts.map((a) => a.def.id + a.enabled).join(',') + status + n + (g.world.held()?.id ?? '');
    if (key === this.lastPromptKey) return;
    this.lastPromptKey = key;
    const b = g.settings.bindings;
    const guided = g.runtime?.mode === 'guided';
    clear(this.promptEl).append(
      h('div', { class: 'name' }, t.inst.name),
      status ? h('div', { class: 'status' }, status) : '',
      h(
        'div',
        { class: 'acts' },
        acts.slice(0, 6).map((a, i) => h('span', { class: a.enabled ? '' : 'blocked' }, i === 0 ? h('span', { class: 'kbd' }, keyLabel(b.interact)) : '•', a.def.label, !a.enabled && guided ? ' ⚠' : '')),
      ),
      h(
        'div',
        { class: 'keys' },
        acts.length > 1 ? h('span', null, h('span', { class: 'kbd' }, keyLabel(b.interact)), 'acciones') : '',
        h('span', null, h('span', { class: 'kbd' }, keyLabel(b.whatIs)), '¿qué es?'),
        n > 1 ? h('span', null, h('span', { class: 'kbd' }, keyLabel(b.next)), `siguiente (${n})`) : '',
        h('span', null, h('span', { class: 'kbd' }, keyLabel(b.focus)), g.closeUp ? 'salir de vista cercana' : 'vista cercana'),
      ),
    );
    this.promptEl.style.display = '';
  }

  private renderHotbar(): void {
    const w = this.game.world;
    const key = w.inventory.join(',') + '|' + w.equipped;
    if (key === this.lastHotbarKey) return;
    this.lastHotbarKey = key;
    clear(this.hotbarEl);
    for (let i = 0; i < 9; i++) {
      const id = w.inventory[i];
      const inst = id ? w.get(id) : undefined;
      const el = h(
        'button',
        { class: 'slot interactive' + (inst && w.equipped === id ? ' eq' : ''), title: inst ? `${inst.name} (${i + 1})` : `Ranura ${i + 1}`, onclick: () => this.game.equipSlot(i) },
        h('span', { class: 'n' }, String(i + 1)),
        inst ? h('div', null, h('span', { class: 'ico' }, iconFor(inst.tags, inst.params.kind)), inst.name.split(' ').slice(0, 2).join(' ')) : '',
      );
      if (i < Math.max(5, w.inventory.length)) this.hotbarEl.appendChild(el);
    }
  }

  refreshHud(): void {
    this.lastHotbarKey = '';
    this.lastPromptKey = '';
  }

  refreshObjectives(): void {
    this.objDirty = true;
  }

  private renderObjectives(): void {
    this.objDirty = false;
    const rt = this.game.runtime;
    if (!rt || rt.status === 'abandoned') {
      this.objEl.style.display = 'none';
      return;
    }
    const def = rt.def;
    const p = rt.progress();
    const cur = rt.current();
    const mode = rt.mode;
    const el = clear(this.objEl);
    el.style.display = '';
    el.append(
      h('div', { class: 'title' }, h('span', null, def.title), h('span', { class: 'tag ' + (mode === 'challenge' ? 'bad' : mode === 'practice' ? 'warn' : 'good') + ' mode' }, MODE_LABEL[mode])),
      h('div', { class: 'progressbar' }, h('div', { style: { width: `${(p.done / p.total) * 100}%` } })),
      h('div', { class: 'muted', style: { fontSize: '0.8em', marginTop: '4px' } }, `${p.done} de ${p.total} pasos`),
    );
    if (rt.status === 'complete') {
      el.append(h('div', { class: 'step' }, '✅ ¡Actividad completa! Responde las preguntas de comprobación.'));
    } else if (mode === 'challenge') {
      el.append(h('div', { class: 'step' }, h('b', null, 'Objetivo: '), def.objective));
    } else if (cur) {
      el.append(
        h(
          'div',
          { class: 'step' },
          h('b', null, cur.title),
          mode === 'guided' ? h('div', null, cur.instruction) : '',
          mode === 'guided' ? h('div', { class: 'why' }, 'Por qué: ', cur.why) : '',
        ),
      );
    }
    if (mode !== 'challenge') {
      el.append(
        h(
          'ul',
          null,
          def.steps
            .filter((s) => !s.optional || rt.steps[s.id].done)
            .map((s) => h('li', { class: rt.steps[s.id].done ? 'done' : cur?.id === s.id ? 'cur' : '' }, rt.steps[s.id].done ? '✔ ' : cur?.id === s.id ? '➤ ' : '○ ', s.title)),
        ),
      );
    }
    el.append(
      h(
        'div',
        { class: 'obj-actions interactive' },
        h('button', { class: 'btn small', onclick: () => this.game.requestHint() }, '💡 Pista'),
        def.id === 'huevos_mexicana' && mode === 'guided' ? h('button', { class: 'btn small', onclick: () => this.showRecipe() }, '📜 Receta') : '',
        h('button', { class: 'btn small ghost', onclick: () => this.panels.open('missions') }, 'Misión'),
      ),
    );
  }

  // ───────────────────────── diálogos ─────────────────────────

  anyOpen(): boolean {
    return !!this.dialog || !!this.panels.current;
  }

  /** El panel lateral del instructor no bloquea el movimiento; los diálogos y paneles centrales sí. */
  capturesInput(): boolean {
    return !!this.dialog || this.panels.blocking;
  }

  openDialog(panel: HTMLElement, onClose?: () => void, dismissable = true): void {
    this.closeDialog();
    const back = h('div', { class: 'backdrop' }, panel);
    if (dismissable) back.addEventListener('mousedown', (e) => e.target === back && this.closeDialog());
    this.layer.appendChild(back);
    this.dialog = back;
    this.dialogClose = onClose ?? null;
    this.game.input.unlockPointer();
    setTimeout(() => panel.querySelector<HTMLElement>('button, input')?.focus(), 30);
  }

  closeDialog(): void {
    if (!this.dialog) return;
    this.dialog.remove();
    this.dialog = null;
    const cb = this.dialogClose;
    this.dialogClose = null;
    cb?.();
  }

  panel(title: string, body: HTMLElement | HTMLElement[], foot: HTMLElement[] = [], cls = 'narrow', onClose?: () => void): HTMLElement {
    return h(
      'div',
      { class: 'panel ' + cls, role: 'dialog', 'aria-label': title },
      h('div', { class: 'panel-head' }, h('h2', null, title), h('button', { class: 'close-x', 'aria-label': 'Cerrar', onclick: () => (onClose ? onClose() : this.closeDialog()) }, '✕')),
      h('div', { class: 'panel-body' }, body),
      foot.length ? h('div', { class: 'panel-foot' }, foot) : '',
    );
  }

  showActionMenu(instId: string, name: string, status: string, acts: AvailableAction[], onPick: (id: string) => void): void {
    const guided = this.game.runtime?.mode === 'guided';
    const list = h(
      'div',
      { class: 'list-actions' },
      acts.map((a, i) =>
        h(
          'button',
          {
            class: 'act-btn' + (a.enabled ? '' : ' blocked'),
            onclick: () => {
              this.closeDialog();
              onPick(a.def.id);
            },
          },
          h('span', { class: 'kbd' }, String(i + 1)),
          h('span', null, a.def.label, !a.enabled && guided ? h('span', { class: 'why' }, h('span', { class: 'warnico' }, '⚠ '), a.why ?? '') : ''),
        ),
      ),
      h(
        'button',
        {
          class: 'act-btn',
          onclick: () => {
            this.closeDialog();
            this.game.whatIs(instId);
          },
        },
        h('span', { class: 'kbd' }, 'Q'),
        h('span', null, '¿Qué es esto? (Atlas del Saber)'),
      ),
    );
    const body = h('div', null, status ? h('div', { class: 'tag blue', style: { marginBottom: '10px' } }, status) : '', list);
    const p = this.panel(name, body);
    p.addEventListener('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= acts.length) {
        e.preventDefault();
        this.closeDialog();
        onPick(acts[n - 1].def.id);
      }
      if (e.key.toLowerCase() === 'q') {
        this.closeDialog();
        this.game.whatIs(instId);
      }
    });
    this.openDialog(p);
  }

  showChoice(title: string, choice: ChoiceDef, onPick: (opt: string) => void): void {
    const kind = choice.kind === 'identify' ? 'Identificación' : choice.kind === 'decision' ? 'Decisión' : 'Concepto';
    const body = h(
      'div',
      null,
      h('div', { class: 'tag warn' }, kind),
      h('h3', { style: { marginTop: '8px' } }, choice.question),
      h(
        'div',
        { class: 'list-actions' },
        choice.options.map((o, i) =>
          h(
            'button',
            {
              class: 'act-btn',
              onclick: () => {
                this.closeDialog();
                onPick(o.id);
              },
            },
            h('span', { class: 'kbd' }, String(i + 1)),
            o.label,
          ),
        ),
      ),
    );
    const p = this.panel(title, body);
    p.addEventListener('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= choice.options.length) {
        this.closeDialog();
        onPick(choice.options[n - 1].id);
      }
    });
    this.openDialog(p);
  }

  showKnowledge(id: string | null, name: string, status: string): void {
    const e = id ? entry(id) : undefined;
    const level = this.game.settings.level;
    const body = h('div', { class: 'knowledge' });
    if (!e) {
      body.append(h('p', null, `${name}: no hay una entrada del Atlas para este objeto todavía.`));
      if (status) body.append(h('p', { class: 'tag blue' }, status));
    } else {
      body.append(
        h('div', { class: 'tag blue' }, e.category),
        status ? h('div', { class: 'tag good' }, 'Estado: ' + status) : '',
        h('p', null, h('b', null, '¿Qué es? '), e.short),
        h('p', null, e.basic),
        level !== 'básico' ? h('div', null, h('h3', null, 'Cómo funciona'), h('p', null, e.detail)) : '',
        level === 'avanzado' && e.technical ? h('div', null, h('h3', null, 'Detalle técnico'), h('p', null, e.technical)) : '',
        e.uses?.length ? h('div', null, h('h3', null, 'Para qué sirve'), h('ul', null, e.uses.map((u) => h('li', null, u)))) : '',
        e.steps?.length ? h('div', null, h('h3', null, 'Procedimiento'), h('ol', null, e.steps.map((u) => h('li', null, u)))) : '',
        e.safety?.length ? h('div', null, h('h3', null, '⚠ Seguridad'), h('ul', null, e.safety.map((u) => h('li', null, u)))) : '',
        e.sim ? h('p', { class: 'muted' }, 'En VITA: ', e.sim) : '',
        h('p', { class: 'muted', style: { fontSize: '0.85em' } }, `Nivel de explicación: ${level}. Cámbialo en Ajustes.`),
      );
    }
    this.openDialog(
      this.panel(e?.title ?? name, body, [
        h('button', { class: 'btn', onclick: () => (this.closeDialog(), this.panels.open('atlas', { entry: e?.id })) }, 'Abrir en el Atlas'),
        h('button', { class: 'btn primary', onclick: () => this.closeDialog() }, 'Entendido'),
      ]),
    );
  }

  showZone(z: Zone): void {
    const body = h(
      'div',
      null,
      h('div', { class: 'tag ' + (z.category === 4 ? 'warn' : z.category === 3 ? 'blue' : 'good') }, `Categoría ${z.category}: ${GEO_LABEL[z.category]}`),
      z.inspiredBy ? h('p', null, h('b', null, 'Inspirado en: '), z.inspiredBy) : '',
      h('p', null, z.note),
      h('p', { class: 'muted' }, 'VITA no usa datos cartográficos en esta versión: ninguna calle ni edificio debe tomarse como geográficamente exacto.'),
    );
    this.openDialog(this.panel(z.name, body, [h('button', { class: 'btn primary', onclick: () => this.closeDialog() }, 'Cerrar')]));
  }

  showRecipe(): void {
    const r = RECIPE_HUEVOS;
    const body = h(
      'div',
      { class: 'knowledge' },
      h('h3', null, 'Ingredientes'),
      h('ul', null, r.ingredients.map((i) => h('li', null, `${i.name}: ${i.qty}`))),
      h('h3', null, 'Utensilios'),
      h('p', null, r.tools.join(' · ')),
      h('h3', null, 'Temperatura y tiempos'),
      h('p', null, r.temperatures),
      h('p', null, r.times),
      h('h3', null, 'Técnicas'),
      h('p', null, r.techniques.join(' · ')),
      h('h3', null, 'Higiene'),
      h('ul', null, r.hygiene.map((x) => h('li', null, x))),
      h('h3', null, 'Condición de éxito'),
      h('p', null, r.success),
    );
    this.openDialog(this.panel('📜 ' + r.name, body, [h('button', { class: 'btn primary', onclick: () => this.closeDialog() }, 'Cerrar')]));
  }

  showDialogue(name: string, personaId: string, acts: ActivityDef[], onClose: () => void): void {
    const p = PERSONAS[personaId];
    const body = h('div', { class: 'dialogue' });
    const tipEl = h('div');
    body.append(h('div', { class: 'npc' }, h('div', { class: 'avatar' }, p?.icon ?? '🙂'), h('div', null, h('div', { class: 'muted' }, p?.role ?? ''), h('p', null, p?.greet ?? '¡Hola!'))), tipEl);
    if (acts.length) {
      body.append(h('h3', { style: { marginTop: '12px' } }, '¿Qué quieres practicar?'));
      for (const a of acts) {
        const state = this.game.profile.activityState(a.id);
        body.append(
          h(
            'div',
            { class: 'card', style: { marginBottom: '8px' } },
            h('h3', null, a.title),
            h('div', null, h('span', { class: 'tag' }, state), h('span', { class: 'tag' }, `~${a.estMinutes} min`), h('span', { class: 'tag' }, '★'.repeat(a.difficulty))),
            h('p', { class: 'muted' }, a.summary),
            h(
              'div',
              { class: 'row' },
              (['guided', 'practice', 'challenge'] as Mode[]).map((m) =>
                h(
                  'button',
                  {
                    class: 'btn small ' + (m === 'guided' ? 'good' : m === 'practice' ? 'teal' : 'primary'),
                    onclick: () => {
                      this.closeDialog();
                      this.game.startActivity(a.id, m);
                    },
                  },
                  MODE_LABEL[m],
                ),
              ),
            ),
          ),
        );
      }
    }
    const tipBtn = h('button', { class: 'btn', onclick: () => this.showTip(tipEl, p?.tips ?? []) }, '💬 Dame un consejo');
    const askBtn = h('button', { class: 'btn', onclick: () => (this.closeDialog(), this.panels.open('instructor')) }, '❓ Tengo una pregunta');
    this.openDialog(this.panel(name, body, [tipBtn, askBtn, h('button', { class: 'btn primary', onclick: () => this.closeDialog() }, 'Adiós')]), onClose);
  }

  private tipIdx = 0;
  private showTip(el: HTMLElement, tips: string[]): void {
    if (!tips.length) return;
    clear(el).append(h('div', { class: 'msg bot', style: { marginTop: '8px' } }, '💡 ' + tips[this.tipIdx++ % tips.length]));
    this.game.audio.sfx('talk');
  }

  activityStarted(def: ActivityDef, mode: Mode, restored = false): void {
    this.objDirty = true;
    this.haltEl.style.display = 'none';
    const intro = mode === 'guided' ? 'Modo guiado: verás cada paso y por qué se hace.' : mode === 'practice' ? 'Modo práctica: menos indicaciones; el instructor intervendrá si detecta dificultades.' : 'Modo desafío: solo el objetivo. Las pistas restan puntos.';
    this.toast(`${restored ? 'Continúa' : 'Comienza'}: **${def.title}**. ${intro}`, 'info', 6000);
    if (!restored) this.toast('⚠ ' + def.disclaimer, 'warn', 9000);
  }

  showQuiz(def: ActivityDef, onDone: (answers: number[] | null) => void): void {
    if (!def.quiz.length) {
      onDone(null);
      return;
    }
    const answers: number[] = def.quiz.map(() => -1);
    const body = h('div', null, h('p', { class: 'muted' }, 'Terminar no es lo mismo que dominar. Responde para demostrar que entiendes el porqué de cada paso.'));
    def.quiz.forEach((q, qi) => {
      const opts = h('div', { class: 'opts' });
      q.options.forEach((o, oi) => {
        const b = h(
          'button',
          {
            class: 'opt',
            onclick: () => {
              answers[qi] = oi;
              for (const c of opts.children) c.classList.remove('sel');
              b.classList.add('sel');
            },
          },
          o,
        );
        opts.appendChild(b);
      });
      body.appendChild(h('div', { class: 'quizq' }, h('b', null, `${qi + 1}. ${q.q}`), opts));
    });
    const send = h(
      'button',
      {
        class: 'btn primary',
        onclick: () => {
          if (answers.some((a) => a < 0) && !confirm('Hay preguntas sin responder. ¿Enviar de todos modos?')) return;
          this.closeDialog();
          onDone(answers);
        },
      },
      'Ver mi evaluación',
    );
    this.openDialog(this.panel('Preguntas de comprobación', body, [send]), undefined, false);
  }

  showEvaluation(ev: Evaluation, badges: string[], mastered: string[]): void {
    const TYPE: Record<string, string> = { safety: 'Seguridad', hygiene: 'Higiene', order: 'Orden', tool: 'Herramienta', identification: 'Identificación', procedure: 'Procedimiento', physics: 'Límite físico', concept: 'Concepto' };
    const body = h(
      'div',
      null,
      this.reportHeader(ev),
      ev.outcome ? h('div', { class: 'card', style: { marginBottom: '10px' } }, h('h3', null, 'Resultado obtenido: ' + ev.outcome.label), h('ul', null, ev.outcome.details.map((d) => h('li', null, d)))) : '',
      h(
        'table',
        { class: 'criteria' },
        ev.criteria.map((c) => h('tr', null, h('td', null, h('b', null, c.label), h('div', { class: 'muted', style: { fontSize: '0.85em' } }, c.detail)), h('td', { style: { width: '120px' } }, h('div', { class: 'meter' }, h('div', { style: { width: `${Math.round(c.score * 100)}%` } }))))),
      ),
      ev.mistakes.length
        ? h('div', null, h('h3', { style: { marginTop: '12px' } }, 'Errores y por qué importan'), h('ul', null, ev.mistakes.map((m) => h('li', null, h('span', { class: 'tag ' + (m.type === 'safety' || m.type === 'hygiene' ? 'bad' : 'warn') }, TYPE[m.type] ?? m.type), m.count > 1 ? `(${m.count}×) ` : '', m.message))))
        : h('p', { class: 'tag good' }, 'Sin errores registrados.'),
      ev.feedback.length ? h('div', null, h('h3', { style: { marginTop: '12px' } }, 'Retroalimentación'), h('ul', null, ev.feedback.map((f) => h('li', null, f)))) : '',
      badges.length ? h('div', { class: 'card' }, h('h3', null, '🏅 Insignias internas de VITA'), badges.map((b) => h('div', null, b)), h('div', { class: 'muted', style: { fontSize: '0.8em' } }, 'Las insignias son marcas de progreso dentro de VITA; no son certificaciones oficiales.')) : '',
      mastered.length ? h('p', { class: 'tag good' }, `Habilidades dominadas: ${mastered.join(', ')}`) : '',
    );
    const next: Mode = ev.mode === 'guided' ? 'practice' : 'challenge';
    this.openDialog(
      this.panel(`Evaluación: ${ev.title}`, body, [
        h('button', { class: 'btn', onclick: () => (this.closeDialog(), this.game.startActivity(ev.activity, ev.mode)) }, '↻ Repetir'),
        ev.mode !== 'challenge' ? h('button', { class: 'btn teal', onclick: () => (this.closeDialog(), this.game.startActivity(ev.activity, next)) }, `Siguiente: ${MODE_LABEL[next]}`) : '',
        h('button', { class: 'btn', onclick: () => (this.closeDialog(), this.panels.open('progress')) }, 'Ver progreso'),
        h('button', { class: 'btn primary', onclick: () => this.closeDialog() }, 'Continuar'),
      ].filter(Boolean) as HTMLElement[], ''),
    );
  }

  /** Encabezado del reporte: anillo de puntuación, veredicto y métricas clave. */
  private reportHeader(ev: Evaluation): HTMLElement {
    const r = 46;
    const circ = 2 * Math.PI * r;
    const color = ev.passed ? '#06d6a0' : ev.completed ? '#ffb347' : '#ef476f';
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ring.setAttribute('viewBox', '0 0 110 110');
    ring.setAttribute('class', 'score-ring');
    ring.innerHTML = `<circle cx="55" cy="55" r="${r}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="10"/>
      <circle cx="55" cy="55" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"
        stroke-dasharray="${(circ * ev.score) / 100} ${circ}" transform="rotate(-90 55 55)"/>
      <text x="55" y="60" text-anchor="middle" class="score-ring-n">${ev.score}</text>`;
    const safety = ev.criteria.find((c) => c.id === 'safety');
    const mm = Math.floor(ev.stats.seconds / 60);
    const ss = String(ev.stats.seconds % 60).padStart(2, '0');
    const metric = (label: string, value: string) => h('div', { class: 'rm' }, h('span', null, label), h('b', null, value));
    return h(
      'div',
      { class: 'report-head' },
      ring,
      h(
        'div',
        { class: 'rh-main' },
        h('span', { class: 'verdict', style: { color } }, ev.passed ? 'Aprobado' : ev.completed ? 'Por mejorar' : 'Incompleto'),
        h('div', { class: 'muted' }, `Modo ${MODE_LABEL[ev.mode].toLowerCase()} · ${mm}:${ss} min`),
        h(
          'div',
          { class: 'rh-metrics' },
          metric('Seguridad', `${Math.round((safety?.score ?? 1) * 100)}%`),
          metric('Errores', String(ev.stats.mistakes)),
          metric('Pistas', String(ev.stats.hints)),
          ev.quiz ? metric('Comprensión', `${ev.quiz.correct}/${ev.quiz.total}`) : '',
        ),
      ),
    );
  }

  instructorSay(text: string, source: 'ai' | 'local'): void {
    this.panels.pushInstructor(text, source, []);
    if (this.panels.current !== 'instructor') this.toast('🎓 ' + text, 'info', 8000);
  }

  // ───────────────────────── paneles ─────────────────────────

  toggle(name: string): void {
    if (this.dialog) return;
    if (this.panels.current === name) this.panels.close();
    else this.panels.open(name);
  }

  private onKey(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement)?.tagName;
    if (e.code === 'Escape') {
      if (this.dialog) {
        this.closeDialog();
        e.preventDefault();
        return;
      }
      if (this.panels.current) {
        this.panels.close();
        return;
      }
      if (this.game.closeUp) {
        this.game.toggleCloseUp();
        return;
      }
      if (document.getElementById('menu')) return;
      if (this.hud.style.display !== 'none') this.panels.open('pause');
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    // Las teclas de panel también cierran su panel.
    if (this.panels.current && !this.dialog) {
      const b = this.game.settings.bindings;
      const map: Record<string, string> = { [b.missions]: 'missions', [b.map]: 'map', [b.progress]: 'progress', [b.instructor]: 'instructor', [b.atlas]: 'atlas', [b.generator]: 'generator', [b.inventory]: 'inventory' };
      if (map[e.code] === this.panels.current) this.panels.close();
    }
  }
}
