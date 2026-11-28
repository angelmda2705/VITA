import type { ActivityDef, Mode } from '../core/activities/types';
import { MODE_LABEL } from '../core/activities/types';
import { COURSES, ENTRIES, TRADES, course, entry, findTrade, genericTradeGuide, search } from '../core/knowledge';
import type { TradeGuide } from '../core/knowledge/types';
import type { MissionSpec } from '../core/generator';
import { DOMAINS, SKILLS, SKILL_BY_ID } from '../core/learning/skills';
import { GEO_LABEL, LANDMARKS, POIS, ZONES } from '../core/world/cityLayout';
import type { Game } from '../game/Game';
import { ACTION_LABEL, type ActionName, DEFAULT_BINDINGS, keyLabel } from '../game/Input';
import { clear, fmtTime, h, iconFor, rich } from './dom';
import { drawCityMap } from './minimap';
import type { UI } from './UI';

const SIDE = new Set(['instructor']);

interface ChatMsg {
  text: string;
  who: 'user' | 'bot';
  source?: 'ai' | 'local';
  basedOn?: string[];
}

export class Panels {
  current: string | null = null;
  private host: HTMLElement;
  private chat: ChatMsg[] = [];
  private chatEl: HTMLElement | null = null;
  private genResult: HTMLElement | null = null;
  private atlasState: { tab: string; entry?: string; course?: string; chapter: number; trade?: TradeGuide } = { tab: 'objetos', chapter: 0 };

  constructor(
    readonly ui: UI,
    readonly game: Game,
  ) {
    this.host = h('div', { class: 'panels' });
    ui.root.appendChild(this.host);
    this.chat.push({ who: 'bot', text: 'Hola, soy tu instructor. Conozco lo que tienes cerca, lo que llevas en las manos y tu misión actual. Pregúntame por qué algo no funciona, qué es un objeto o pídeme una pista.', source: 'local' });
  }

  /** ¿El panel actual bloquea el movimiento? Los paneles laterales no. */
  get blocking(): boolean {
    return !!this.current && !SIDE.has(this.current);
  }

  open(name: string, opts: Record<string, string | undefined> = {}): void {
    this.close();
    this.current = name;
    if (opts.entry) this.atlasState = { tab: 'objetos', entry: opts.entry, chapter: 0 };
    const build: Record<string, () => HTMLElement> = {
      instructor: () => this.instructorPanel(),
      missions: () => this.missionsPanel(),
      map: () => this.mapPanel(),
      progress: () => this.progressPanel(),
      atlas: () => this.atlasPanel(),
      generator: () => this.generatorPanel(),
      inventory: () => this.inventoryPanel(),
      settings: () => this.settingsPanel(),
      pause: () => this.pausePanel(),
      help: () => this.helpPanel(),
      about: () => this.aboutPanel(),
    };
    const p = build[name]?.();
    if (!p) return;
    const wrap = SIDE.has(name) ? h('div', { class: 'side-wrap' }, p) : h('div', { class: 'backdrop' }, p);
    if (!SIDE.has(name)) wrap.addEventListener('mousedown', (e) => e.target === wrap && this.close());
    this.host.appendChild(wrap);
    if (this.blocking) {
      this.game.input.unlockPointer();
      if (name === 'pause' || !document.getElementById('menu')) this.game.setPaused(true);
    }
    setTimeout(() => p.querySelector<HTMLElement>('input, button')?.focus(), 30);
  }

  close(): void {
    if (!this.current) return;
    const wasBlocking = this.blocking;
    this.current = null;
    clear(this.host);
    this.chatEl = null;
    if (wasBlocking && !document.getElementById('menu')) this.game.setPaused(false);
  }

  private frame(title: string, body: HTMLElement | (HTMLElement | string)[], foot: HTMLElement[] = [], cls = ''): HTMLElement {
    return h(
      'div',
      { class: 'panel ' + (SIDE.has(this.current ?? '') ? 'side' : cls), role: 'dialog', 'aria-label': title },
      h('div', { class: 'panel-head' }, h('h2', null, title), h('button', { class: 'close-x', 'aria-label': 'Cerrar', onclick: () => this.close() }, '✕')),
      h('div', { class: 'panel-body' }, body),
      foot.length ? h('div', { class: 'panel-foot' }, foot) : '',
    );
  }

  // ───────────────────────── Instructor ─────────────────────────

  pushInstructor(text: string, source: 'ai' | 'local', basedOn: string[]): void {
    this.chat.push({ who: 'bot', text, source, basedOn });
    this.renderChat();
  }

  private renderChat(): void {
    if (!this.chatEl) return;
    clear(this.chatEl);
    for (const m of this.chat.slice(-40)) {
      this.chatEl.appendChild(
        h(
          'div',
          { class: 'msg ' + m.who },
          m.who === 'bot' ? h('span', { class: 'ai-badge' + (m.source === 'ai' ? '' : ' local'), style: { marginRight: '6px' } }, m.source === 'ai' ? 'IA' : 'Reglas') : '',
          rich(m.text),
          m.basedOn?.length ? h('span', { class: 'based' }, 'Basado en: ' + m.basedOn.join(' · ')) : '',
        ),
      );
    }
    this.chatEl.parentElement!.scrollTop = 1e6;
  }

  private async askInstructor(q: string): Promise<void> {
    if (!q.trim()) return;
    this.chat.push({ who: 'user', text: q });
    const thinking: ChatMsg = { who: 'bot', text: '…', source: this.game.ai.active ? 'ai' : 'local' };
    this.chat.push(thinking);
    this.renderChat();
    const a = await this.game.ask(q);
    this.chat.pop();
    this.chat.push({ who: 'bot', text: a.text, source: a.source, basedOn: a.basedOn });
    this.renderChat();
    if (a.quiz) this.renderQuizInChat(a.quiz);
  }

  private renderQuizInChat(q: { q: string; options: string[]; answer: number; explain: string }): void {
    if (!this.chatEl) return;
    const box = h('div', { class: 'msg bot' }, h('b', null, q.q));
    q.options.forEach((o, i) =>
      box.appendChild(
        h(
          'button',
          {
            class: 'opt',
            style: { display: 'block', width: '100%', marginTop: '6px' },
            onclick: () => {
              this.chat.push({ who: 'bot', text: (i === q.answer ? '✅ ¡Correcto! ' : `❌ No. La respuesta es: ${q.options[q.answer]}. `) + q.explain, source: 'local' });
              this.renderChat();
            },
          },
          o,
        ),
      ),
    );
    this.chatEl.appendChild(box);
  }

  private instructorPanel(): HTMLElement {
    const chat = h('div', { class: 'chat' });
    this.chatEl = chat;
    const input = h('input', { placeholder: 'Escribe tu pregunta…', 'aria-label': 'Pregunta para el instructor' }) as HTMLInputElement;
    const send = () => {
      const q = input.value;
      input.value = '';
      void this.askInstructor(q);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') send();
      e.stopPropagation();
    });
    const quick = ['¿Qué hago ahora?', '¿Por qué no puedo hacer esto?', '¿Qué es esto?', '¿Qué he hecho hasta ahora?', '¿Qué hice mal?', 'Pregúntame algo', '¿Qué me recomiendas?'];
    const status = this.game.ai.active ? `Instructor con IA (${this.game.ai.model}). Las preguntas sobre el estado del mundo se responden con las reglas exactas de la simulación.` : 'Instructor local basado en reglas: responde con el estado real de la simulación. Para preguntas abiertas conecta una API de IA en el servidor.';
    const p = this.frame('🎓 Instructor', [
      h('div', { class: 'muted', style: { fontSize: '0.82em', marginBottom: '8px' } }, status),
      chat,
    ], [
      h('div', { style: { width: '100%' } }, h('div', { class: 'quick' }, quick.map((q) => h('button', { class: 'chip', onclick: () => void this.askInstructor(q) }, q))), h('div', { class: 'chat-input' }, input, h('button', { class: 'btn primary', onclick: send }, 'Enviar'))),
    ]);
    setTimeout(() => this.renderChat(), 0);
    return p;
  }

  // ───────────────────────── Misiones ─────────────────────────

  private activityCard(a: ActivityDef): HTMLElement {
    const g = this.game;
    const state = g.profile.activityState(a.id);
    const best = g.profile.bestScore(a.id);
    const active = g.runtime?.def.id === a.id;
    const stTag = state === 'dominada' ? 'good' : state === 'completada' ? 'blue' : state === 'en progreso' ? 'warn' : '';
    return h(
      'div',
      { class: 'card' },
      h('h3', null, a.title),
      h(
        'div',
        null,
        h('span', { class: 'tag ' + stTag }, state),
        best !== null ? h('span', { class: 'tag' }, `Mejor: ${best}`) : '',
        h('span', { class: 'tag' }, '★'.repeat(a.difficulty)),
        h('span', { class: 'tag' }, `~${a.estMinutes} min`),
        a.generated ? h('span', { class: 'tag blue' }, 'Generada') : '',
      ),
      h('p', { class: 'muted' }, a.summary),
      h('div', { class: 'muted', style: { fontSize: '0.8em' } }, `Lugar: ${LANDMARKS.find((l) => l.interior === a.scene)?.name ?? a.scene}`),
      active
        ? h(
            'div',
            { class: 'row' },
            h('span', { class: 'tag good' }, `En curso (${MODE_LABEL[g.runtime!.mode]})`),
            h('button', { class: 'btn small', onclick: () => (this.close(), g.startActivity(a.id, g.runtime!.mode)) }, '↻ Reiniciar'),
            h('button', { class: 'btn small danger', onclick: () => (this.close(), g.abandonActivity()) }, 'Abandonar'),
          )
        : h(
            'div',
            { class: 'row' },
            (['guided', 'practice', 'challenge'] as Mode[]).map((m) =>
              h('button', { class: 'btn small ' + (m === 'guided' ? 'good' : m === 'practice' ? 'teal' : 'primary'), onclick: () => (this.close(), g.startActivity(a.id, m)) }, MODE_LABEL[m]),
            ),
          ),
    );
  }

  private missionsPanel(): HTMLElement {
    const g = this.game;
    const acts = g.allActivities();
    const recs = g.profile.recommendations(acts);
    return this.frame(
      '🎯 Misiones',
      [
        h('p', { class: 'muted' }, 'Cada actividad tiene tres modos: Guiado (instrucciones paso a paso), Práctica (menos indicaciones) y Desafío (solo el objetivo). El dominio exige un desafío limpio y repetir con éxito.'),
        recs.length ? h('div', { class: 'card', style: { marginBottom: '12px' } }, h('h3', null, 'Recomendado para ti'), recs.slice(0, 3).map((r) => h('div', null, '• ', r.text, h('span', { class: 'muted' }, ` — ${r.reason}`)))) : '',
        h('div', { class: 'grid' }, acts.map((a) => this.activityCard(a))),
      ],
      [h('button', { class: 'btn', onclick: () => this.open('generator') }, '✨ Crear una misión nueva'), h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')],
    );
  }

  // ───────────────────────── Mapa ─────────────────────────

  private mapPanel(): HTMLElement {
    const c = h('canvas', { width: 1100, height: 860 }) as HTMLCanvasElement;
    const g = this.game;
    drawCityMap(c, g.area?.id === 'ciudad' ? { x: g.player.pos.x, z: g.player.pos.z, yaw: g.player.yaw } : null, true);
    const COLORS: Record<number, string> = { 1: '#06d6a0', 2: '#4cc9f0', 3: '#ffd166', 4: '#ff7a3d' };
    const legend = h(
      'div',
      { class: 'legend', style: { flex: '1', minWidth: '240px' } },
      h('h3', null, 'Categorías geográficas'),
      ([1, 2, 3, 4] as const).map((k) => h('div', null, h('span', { class: 'sw', style: { background: COLORS[k] } }), GEO_LABEL[k])),
      h('p', { class: 'muted', style: { fontSize: '0.85em' } }, 'Ninguna zona de esta versión es geografía real: no se usaron datos cartográficos. Las calles son ficticias.'),
      h('h3', null, 'Zonas'),
      ZONES.map((z) => h('div', null, h('span', { class: 'sw', style: { background: COLORS[z.category] } }), h('span', null, h('b', null, z.name), h('span', { class: 'muted' }, ` — ${z.inspiredBy ?? 'ficticia'}`)))),
      h('h3', null, 'Lugares para aprender'),
      LANDMARKS.map((l) => h('div', null, '📍 ', l.name, g.availableScenes.has(l.interior ?? '') ? '' : h('span', { class: 'muted' }, ' (próximamente)'))),
    );
    return this.frame('🗺️ Mapa de la región (estilizada)', h('div', { class: 'mapwrap' }, c, legend), [h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')], '');
  }

  // ───────────────────────── Progreso ─────────────────────────

  private progressPanel(): HTMLElement {
    const g = this.game;
    const p = g.profile;
    const d = p.data;
    const tabs = h('div', { class: 'tabs' });
    const content = h('div');
    const domains = DOMAINS.filter((dm) => SKILLS.some((s) => s.domain === dm.id));
    let current = 'resumen';
    const show = (t: string) => {
      current = t;
      for (const c of tabs.children) c.classList.toggle('on', (c as HTMLElement).dataset.t === t);
      clear(content);
      if (t === 'resumen') content.append(this.progressSummary());
      else content.append(this.skillMap(t));
    };
    tabs.append(h('button', { class: 'chip on', 'data-t': 'resumen', onclick: () => show('resumen') }, 'Resumen'));
    for (const dm of domains) tabs.append(h('button', { class: 'chip', 'data-t': dm.id, onclick: () => show(dm.id) }, `${dm.icon} ${dm.name}`));
    show(current);
    return this.frame(
      `📈 Progreso de ${d.name}`,
      [tabs, content],
      [h('div', { class: 'muted', style: { flex: '1', fontSize: '0.8em' } }, 'Las insignias de VITA son marcas internas de progreso, no certificaciones profesionales.'), h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')],
    );
  }

  private progressSummary(): HTMLElement {
    const g = this.game;
    const p = g.profile;
    const d = p.data;
    const acts = g.allActivities();
    const recs = p.recommendations(acts);
    const errs = p.frequentErrors(6);
    const practiced = Object.values(d.skills).filter((s) => s.ok + s.err > 0).length;
    const demonstrated = Object.keys(d.skills).filter((k) => ['competente', 'dominado'].includes(p.level(k))).length;
    const pending = d.started.filter((a) => !['completada', 'dominada'].includes(p.activityState(a)));
    return h(
      'div',
      null,
      h(
        'div',
        { class: 'stats' },
        h('div', { class: 'stat' }, h('span', { class: 'muted' }, 'Tiempo de práctica'), h('b', null, fmtTime(d.practiceSeconds))),
        h('div', { class: 'stat' }, h('span', { class: 'muted' }, 'Intentos'), h('b', null, String(d.attempts.length))),
        h('div', { class: 'stat' }, h('span', { class: 'muted' }, 'Habilidades practicadas'), h('b', null, String(practiced))),
        h('div', { class: 'stat' }, h('span', { class: 'muted' }, 'Demostradas'), h('b', null, String(demonstrated))),
        h('div', { class: 'stat' }, h('span', { class: 'muted' }, 'Pistas usadas'), h('b', null, String(d.hintsUsed))),
        h('div', { class: 'stat' }, h('span', { class: 'muted' }, 'Insignias'), h('b', null, String(d.badges.length))),
      ),
      h('div', { class: 'grid' },
        h('div', { class: 'card' }, h('h3', null, 'Actividades'), acts.map((a) => h('div', null, h('span', { class: 'tag' }, p.activityState(a.id)), a.title, p.bestScore(a.id) !== null ? h('span', { class: 'muted' }, ` · mejor ${p.bestScore(a.id)}`) : ''))),
        h('div', { class: 'card' }, h('h3', null, 'Recomendaciones'), recs.length ? recs.map((r) => h('div', { style: { marginBottom: '6px' } }, '• ', r.text, h('div', { class: 'muted', style: { fontSize: '0.85em' } }, r.reason))) : h('p', { class: 'muted' }, 'Completa una actividad para recibir recomendaciones.')),
        h('div', { class: 'card' }, h('h3', null, 'Errores frecuentes'), errs.length ? errs.map((e) => h('div', { style: { marginBottom: '4px' } }, h('span', { class: 'tag warn' }, `${e.count}×`), e.message)) : h('p', { class: 'muted' }, 'Sin errores registrados.')),
        h('div', { class: 'card' }, h('h3', null, 'Misiones pendientes'), pending.length ? pending.map((a) => h('div', null, '• ', acts.find((x) => x.id === a)?.title ?? a)) : h('p', { class: 'muted' }, 'Ninguna.')),
        h('div', { class: 'card' }, h('h3', null, '🏅 Insignias'), d.badges.length ? d.badges.map((b) => h('div', null, b.title)) : h('p', { class: 'muted' }, 'Aún no tienes insignias.')),
        h(
          'div',
          { class: 'card' },
          h('h3', null, 'Historial'),
          d.attempts.length
            ? [...d.attempts].reverse().slice(0, 10).map((a) => h('div', { style: { fontSize: '0.88em' } }, `${new Date(a.at).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })} · ${a.title} · ${MODE_LABEL[a.mode]} · ${a.score} pts ${a.passed ? '✔' : ''}`))
            : h('p', { class: 'muted' }, 'Sin intentos todavía.'),
        ),
      ),
    );
  }

  /** Mapa de habilidades: grafo de prerrequisitos coloreado por nivel demostrado. */
  private skillMap(domain: string): HTMLElement {
    const p = this.game.profile;
    const nodes = SKILLS.filter((s) => s.domain === domain);
    const depth = new Map<string, number>();
    const dep = (id: string): number => {
      if (depth.has(id)) return depth.get(id)!;
      const n = SKILL_BY_ID.get(id)!;
      const v = n.requires.length ? 1 + Math.max(...n.requires.map(dep)) : 0;
      depth.set(id, v);
      return v;
    };
    nodes.forEach((n) => dep(n.id));
    const cols = new Map<number, string[]>();
    for (const n of nodes) cols.set(depth.get(n.id)!, [...(cols.get(depth.get(n.id)!) ?? []), n.id]);
    const W = 900;
    const H = 360;
    const nc = Math.max(...cols.keys()) + 1;
    const pos = new Map<string, [number, number]>();
    for (const [c, ids] of cols) ids.forEach((id, i) => pos.set(id, [80 + (c * (W - 160)) / Math.max(1, nc - 1), ((i + 1) * H) / (ids.length + 1)]));
    const LC: Record<string, string> = { nuevo: '#5c6384', practicando: '#ffb703', competente: '#4cc9f0', dominado: '#06d6a0' };
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const n of nodes)
      for (const r of n.requires) {
        const a = pos.get(r);
        const b = pos.get(n.id);
        if (!a || !b) continue;
        const l = document.createElementNS(ns, 'path');
        l.setAttribute('d', `M${a[0]},${a[1]} C${(a[0] + b[0]) / 2},${a[1]} ${(a[0] + b[0]) / 2},${b[1]} ${b[0]},${b[1]}`);
        l.setAttribute('stroke', 'rgba(255,255,255,0.35)');
        l.setAttribute('stroke-width', '3');
        l.setAttribute('fill', 'none');
        svg.appendChild(l);
      }
    for (const n of nodes) {
      const [x, y] = pos.get(n.id)!;
      const lvl = p.level(n.id);
      const g = document.createElementNS(ns, 'g');
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', String(x - 78));
      rect.setAttribute('y', String(y - 26));
      rect.setAttribute('width', '156');
      rect.setAttribute('height', '52');
      rect.setAttribute('rx', '16');
      rect.setAttribute('fill', LC[lvl]);
      rect.setAttribute('stroke', 'white');
      rect.setAttribute('stroke-width', lvl === 'dominado' ? '4' : '1.5');
      const t1 = document.createElementNS(ns, 'text');
      t1.setAttribute('x', String(x));
      t1.setAttribute('y', String(y - 3));
      t1.setAttribute('text-anchor', 'middle');
      t1.setAttribute('font-size', '14');
      t1.setAttribute('font-weight', '800');
      t1.setAttribute('fill', '#0d1020');
      t1.textContent = n.name.length > 22 ? n.name.slice(0, 21) + '…' : n.name;
      const t2 = document.createElementNS(ns, 'text');
      t2.setAttribute('x', String(x));
      t2.setAttribute('y', String(y + 15));
      t2.setAttribute('text-anchor', 'middle');
      t2.setAttribute('font-size', '12');
      t2.setAttribute('fill', '#0d1020');
      t2.textContent = lvl;
      const title = document.createElementNS(ns, 'title');
      title.textContent = `${n.name}: ${n.description}`;
      g.append(rect, t1, t2, title);
      svg.appendChild(g);
    }
    const dm = DOMAINS.find((d) => d.id === domain)!;
    return h(
      'div',
      { class: 'skillmap' },
      h('p', { class: 'muted' }, `${dm.icon} ${dm.name}: las flechas indican qué conocimientos se apoyan en otros. Un nodo se marca "dominado" solo con evidencia de ejecución correcta en modo desafío.`),
      svg as unknown as HTMLElement,
      h('div', { class: 'legend', style: { display: 'flex', gap: '14px', flexWrap: 'wrap' } }, Object.entries(LC).map(([k, c]) => h('div', null, h('span', { class: 'sw', style: { background: c } }), k))),
      h('ul', null, nodes.map((n) => h('li', null, h('b', null, n.name), ': ', n.description, ' — ', h('span', { class: 'muted' }, p.level(n.id))))),
    );
  }

  // ───────────────────────── Atlas ─────────────────────────

  private atlasPanel(): HTMLElement {
    const body = h('div');
    const render = () => {
      clear(body);
      const st = this.atlasState;
      const tabs = h(
        'div',
        { class: 'tabs' },
        [
          ['objetos', '🔧 Objetos y conceptos'],
          ['cursos', '📘 Cursos'],
          ['oficios', '👷 Atlas de oficios'],
        ].map(([id, label]) => h('button', { class: 'chip' + (st.tab === id ? ' on' : ''), onclick: () => ((this.atlasState = { tab: id, chapter: 0 }), render()) }, label)),
      );
      const searchIn = h('input', { placeholder: 'Busca: gato, sartén, motor, soldador…', 'aria-label': 'Buscar en el Atlas' }) as HTMLInputElement;
      const results = h('div');
      searchIn.addEventListener('input', () => {
        clear(results);
        for (const hit of search(searchIn.value, 8)) {
          const title = hit.kind === 'trade' ? hit.item.name : hit.item.title;
          results.appendChild(
            h(
              'button',
              {
                class: 'act-btn',
                style: { width: '100%', marginBottom: '4px' },
                onclick: () => {
                  if (hit.kind === 'entry') this.atlasState = { tab: 'objetos', entry: hit.item.id, chapter: 0 };
                  else if (hit.kind === 'course') this.atlasState = { tab: 'cursos', course: hit.item.id, chapter: 0 };
                  else this.atlasState = { tab: 'oficios', trade: hit.item, chapter: 0 };
                  render();
                },
              },
              hit.kind === 'entry' ? '🔧' : hit.kind === 'course' ? '📘' : '👷',
              title,
            ),
          );
        }
      });
      searchIn.addEventListener('keydown', (e) => e.stopPropagation());
      body.append(tabs, h('div', { class: 'chat-input', style: { marginBottom: '10px' } }, searchIn), results);
      if (st.tab === 'objetos') body.append(this.atlasEntries(render));
      else if (st.tab === 'cursos') body.append(this.atlasCourses(render));
      else body.append(this.atlasTrades(render));
    };
    render();
    return this.frame('📚 Atlas del Saber', body, [h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')]);
  }

  private atlasEntries(render: () => void): HTMLElement {
    const st = this.atlasState;
    if (st.entry) {
      const e = entry(st.entry);
      if (e) {
        return h(
          'div',
          { class: 'knowledge card' },
          h('button', { class: 'btn small ghost', onclick: () => ((st.entry = undefined), render()) }, '← Volver'),
          h('h2', { style: { marginTop: '10px' } }, e.title),
          h('span', { class: 'tag blue' }, e.category),
          h('p', null, h('b', null, '¿Qué es? '), e.short),
          h('h3', null, 'Explicación sencilla'),
          h('p', null, e.basic),
          h('h3', null, 'Cómo funciona'),
          h('p', null, e.detail),
          e.technical ? h('div', null, h('h3', null, 'Nivel avanzado'), h('p', null, e.technical)) : '',
          e.uses?.length ? h('div', null, h('h3', null, 'Usos'), h('ul', null, e.uses.map((u) => h('li', null, u)))) : '',
          e.steps?.length ? h('div', null, h('h3', null, 'Pasos'), h('ol', null, e.steps.map((u) => h('li', null, u)))) : '',
          e.safety?.length ? h('div', null, h('h3', null, '⚠ Seguridad'), h('ul', null, e.safety.map((u) => h('li', null, u)))) : '',
          e.facts?.length ? h('div', null, h('h3', null, 'Datos'), h('ul', null, e.facts.map((u) => h('li', null, u)))) : '',
          e.related?.length ? h('div', null, h('h3', null, 'Relacionado'), e.related.map((r) => h('button', { class: 'chip', style: { margin: '2px' }, onclick: () => (course(r) ? (this.atlasState = { tab: 'cursos', course: r, chapter: 0 }) : (st.entry = r), render()) }, entry(r)?.title ?? course(r)?.title ?? r))) : '',
          e.sim ? h('p', { class: 'muted' }, 'En VITA: ', e.sim) : '',
        );
      }
    }
    const cats = [...new Set(ENTRIES.map((e) => e.category))];
    return h(
      'div',
      null,
      cats.map((c) => h('div', null, h('h3', { style: { marginTop: '10px', textTransform: 'capitalize' } }, c), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } }, ENTRIES.filter((e) => e.category === c).map((e) => h('button', { class: 'chip', onclick: () => ((st.entry = e.id), render()) }, e.title))))),
    );
  }

  private atlasCourses(render: () => void): HTMLElement {
    const st = this.atlasState;
    const c = st.course ? course(st.course) : undefined;
    if (c) {
      const ch = c.chapters[st.chapter];
      const check = h('div');
      if (ch.check) {
        const k = ch.check;
        check.append(
          h('h3', null, '✔ Comprueba'),
          h('p', null, k.q),
          ...k.options.map((o, i) =>
            h(
              'button',
              {
                class: 'opt',
                style: { display: 'block', width: '100%', marginBottom: '6px' },
                onclick: (ev: Event) => {
                  const b = ev.currentTarget as HTMLElement;
                  b.classList.add('sel');
                  b.textContent = (i === k.answer ? '✅ ' : '❌ ') + o + (i === k.answer ? ` — ${k.explain}` : '');
                },
              },
              o,
            ),
          ),
        );
      }
      return h(
        'div',
        { class: 'card knowledge' },
        h('button', { class: 'btn small ghost', onclick: () => ((st.course = undefined), render()) }, '← Cursos'),
        h('h2', { style: { marginTop: '10px' } }, c.title),
        h('div', { class: 'tabs' }, c.chapters.map((x, i) => h('button', { class: 'chip' + (i === st.chapter ? ' on' : ''), onclick: () => ((st.chapter = i), render()) }, String(i + 1)))),
        h('h3', null, ch.title),
        h('p', null, ch.body),
        h('ul', null, ch.keyPoints.map((k) => h('li', null, k))),
        check,
        h(
          'div',
          { class: 'row' },
          st.chapter > 0 ? h('button', { class: 'btn small', onclick: () => (st.chapter--, render()) }, '← Anterior') : '',
          st.chapter < c.chapters.length - 1 ? h('button', { class: 'btn small primary', onclick: () => (st.chapter++, render()) }, 'Siguiente →') : h('span', { class: 'tag good' }, 'Fin del curso'),
        ),
      );
    }
    return h(
      'div',
      { class: 'grid' },
      COURSES.map((x) => h('div', { class: 'card' }, h('h3', null, x.title), h('span', { class: 'tag' }, x.level), h('span', { class: 'tag' }, `${x.chapters.length} capítulos`), h('p', { class: 'muted' }, x.summary), h('button', { class: 'btn small primary', onclick: () => ((st.course = x.id), (st.chapter = 0), render()) }, 'Abrir curso'))),
    );
  }

  private atlasTrades(render: () => void): HTMLElement {
    const st = this.atlasState;
    const wrap = h('div');
    const input = h('input', { placeholder: '¿Qué trabajo quieres entender? (p. ej. "apicultor", "piloto", "soldador")' }) as HTMLInputElement;
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') go();
    });
    const status = h('div', { class: 'muted', style: { margin: '6px 0' } });
    const go = async () => {
      const q = input.value.trim();
      if (!q) return;
      const found = findTrade(q);
      if (found) {
        st.trade = found;
        render();
        return;
      }
      if (this.game.ai.active) {
        status.textContent = 'Consultando a la IA…';
        const g = await this.game.ai.tradeGuide(q);
        st.trade = g ?? genericTradeGuide(q);
      } else st.trade = genericTradeGuide(q);
      render();
    };
    wrap.append(h('p', { class: 'muted' }, 'Cualquier trabajo, sin importar la dificultad: qué hace, herramientas, conceptos, ruta de aprendizaje, seguridad y cómo se certifica en la vida real.'), h('div', { class: 'chat-input' }, input, h('button', { class: 'btn primary', onclick: go }, 'Explícame')), status);
    if (st.trade) {
      const t = st.trade;
      wrap.append(
        h(
          'div',
          { class: 'card knowledge', style: { marginTop: '10px' } },
          h('button', { class: 'btn small ghost', onclick: () => ((st.trade = undefined), render()) }, '← Oficios'),
          h('h2', { style: { marginTop: '10px' } }, t.name),
          h('span', { class: 'tag' }, 'Dificultad ' + '★'.repeat(t.difficulty)),
          t.generated ? h('span', { class: 'tag warn' }, this.game.ai.active && t.id.startsWith('ai_') ? 'Generado por IA (sin revisión humana)' : 'Guía genérica (sin contenido revisado)') : h('span', { class: 'tag good' }, 'Contenido curado'),
          h('p', null, t.summary),
          t.whatTheyDo.length ? h('div', null, h('h3', null, 'Qué hace'), h('ul', null, t.whatTheyDo.map((x) => h('li', null, x)))) : '',
          t.tools.length ? h('div', null, h('h3', null, 'Herramientas'), h('ul', null, t.tools.map((x) => h('li', null, h('b', null, x.name), ': ', x.what)))) : '',
          t.concepts.length ? h('div', null, h('h3', null, 'Conceptos clave'), h('ul', null, t.concepts.map((x) => h('li', null, h('b', null, x.name), ': ', x.what)))) : '',
          t.roadmap.length ? h('div', null, h('h3', null, 'Ruta de aprendizaje'), t.roadmap.map((r) => h('div', null, h('b', null, r.stage + ': '), r.goals.join(' · ')))) : '',
          t.safety.length ? h('div', null, h('h3', null, '⚠ Seguridad'), h('ul', null, t.safety.map((x) => h('li', null, x)))) : '',
          h('h3', null, 'En la vida real'),
          h('p', null, t.realWorld),
          t.vita ? h('div', { class: 'card' }, h('b', null, 'Practica en VITA: '), t.vita.note, h('div', { class: 'row' }, t.vita.activities.filter((a) => this.game.allActivities().some((x) => x.id === a)).map((a) => h('button', { class: 'btn small good', onclick: () => (this.close(), this.game.startActivity(a, 'guided')) }, this.game.allActivities().find((x) => x.id === a)!.title)))) : '',
        ),
      );
    } else {
      wrap.append(h('div', { class: 'grid', style: { marginTop: '10px' } }, TRADES.map((t) => h('button', { class: 'card', style: { textAlign: 'left', color: 'inherit', cursor: 'pointer' }, onclick: () => ((st.trade = t), render()) }, h('h3', null, t.name), h('span', { class: 'tag' }, '★'.repeat(t.difficulty)), h('p', { class: 'muted' }, t.summary)))));
    }
    return wrap;
  }

  // ───────────────────────── Generador ─────────────────────────

  private generatorPanel(): HTMLElement {
    const g = this.game;
    const ta = h('textarea', { rows: 2, placeholder: 'Ej.: "Quiero aprender a picar verduras", "revisar la presión de las llantas", "reparar una bicicleta"' }) as HTMLTextAreaElement;
    ta.addEventListener('keydown', (e) => e.stopPropagation());
    const result = h('div');
    this.genResult = result;
    const run = async () => {
      const q = ta.value.trim();
      if (!q) return;
      clear(result).append(h('p', { class: 'muted' }, g.ai.active ? 'Generando con IA y validando contra el catálogo…' : 'Componiendo con el generador local…'));
      const r = await g.generateMission(q);
      clear(result);
      const card = h('div', { class: 'card' }, h('div', null, h('span', { class: 'tag ' + (r.ok ? 'good' : 'warn') }, r.ok ? 'Validada' : 'No habilitada'), h('span', { class: 'tag blue' }, r.source === 'ai' ? 'Generada con IA' : 'Generador local')), h('p', null, r.message));
      if (r.issues?.length) card.append(h('ul', null, r.issues.map((i) => h('li', null, i))));
      if (r.def && r.spec) {
        const spec: MissionSpec = r.spec;
        card.append(
          h('h3', null, spec.title),
          h('p', { class: 'muted' }, spec.summary),
          spec.prerequisites.length ? h('p', null, h('b', null, 'Conocimientos previos: '), spec.prerequisites.join(', ')) : '',
          h('ol', null, spec.steps.map((s) => h('li', null, s.title, h('span', { class: 'muted' }, ` → ${s.target}.${s.action}${s.count ? ` ×${s.count}` : ''}`)))),
          spec.commonErrors.length ? h('p', null, h('b', null, 'Errores comunes: '), spec.commonErrors.map((e) => e.title).join(', ')) : '',
          h('p', { class: 'muted', style: { fontSize: '0.85em' } }, 'Validación: esquema estructurado, lista permitida de objetos y acciones, y ensayo en seco con las reglas y guardias de seguridad del escenario. La IA no inserta código en el motor.'),
          h(
            'div',
            { class: 'row' },
            (['guided', 'practice', 'challenge'] as Mode[]).map((m) =>
              h(
                'button',
                {
                  class: 'btn small ' + (m === 'guided' ? 'good' : m === 'practice' ? 'teal' : 'primary'),
                  onclick: () => {
                    g.enableGenerated(spec, r.def!);
                    this.close();
                    g.startActivity(r.def!.id, m);
                  },
                },
                'Comenzar: ' + MODE_LABEL[m],
              ),
            ),
            h('button', { class: 'btn small', onclick: () => (g.enableGenerated(spec, r.def!), this.ui.toast('Misión guardada en tu lista.', 'success')) }, 'Guardar en mis misiones'),
          ),
        );
      }
      if (r.existing?.length) card.append(h('h3', null, 'Actividades existentes relacionadas'), ...r.existing.map((a) => this.activityCard(a)));
      result.append(card);
    };
    const examples = ['Quiero aprender a picar verduras', 'Revisar la presión de las llantas', 'Asegurar un auto antes de trabajar', 'Batir huevos', 'Controlar el fuego de la estufa', 'Reparar una bicicleta', 'Aprender a soldar'];
    return this.frame(
      '✨ Generador de misiones',
      [
        h('p', { class: 'muted' }, 'Escribe qué quieres aprender. VITA identifica la habilidad, busca los objetos disponibles, verifica qué acciones puede simular y arma una misión con objetivos, pistas y evaluación. Si faltan componentes, te lo dice y ofrece alternativas.'),
        h('div', { class: 'chat-input' }, ta, h('button', { class: 'btn primary', onclick: run }, 'Generar')),
        h('div', { class: 'quick' }, examples.map((e) => h('button', { class: 'chip', onclick: () => ((ta.value = e), void run()) }, e))),
        result,
        g.generated.length ? h('div', null, h('h3', { style: { marginTop: '12px' } }, 'Mis misiones generadas'), h('div', { class: 'grid' }, g.generated.map((x) => this.activityCard(x.def)))) : '',
      ],
      [h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')],
    );
  }

  // ───────────────────────── Inventario ─────────────────────────

  private inventoryPanel(): HTMLElement {
    const w = this.game.world;
    const body = h('div');
    if (!w.inventory.length) body.append(h('p', { class: 'muted' }, 'No llevas nada. Acércate a un objeto y usa "Tomar".'));
    body.append(
      h(
        'div',
        { class: 'grid' },
        w.inventory.map((id, i) => {
          const inst = w.get(id)!;
          const a = w.archOf(inst);
          return h(
            'div',
            { class: 'card' },
            h('h3', null, iconFor(inst.tags, inst.params.kind), ' ', inst.name, w.equipped === id ? h('span', { class: 'tag good', style: { marginLeft: '6px' } }, 'en la mano') : ''),
            h('p', { class: 'muted' }, a.description),
            a.status ? h('div', { class: 'tag blue' }, a.status(inst.state)) : '',
            h(
              'div',
              { class: 'row' },
              h('button', { class: 'btn small', onclick: () => (this.game.equipSlot(i), this.open('inventory')) }, `Equipar (${i + 1})`),
              h('button', { class: 'btn small', onclick: () => (w.equip(id), this.close(), this.game.drop()) }, 'Soltar'),
              h('button', { class: 'btn small ghost', onclick: () => (this.close(), this.game.whatIs(id)) }, '¿Qué es?'),
            ),
          );
        }),
      ),
      h('p', { class: 'muted', style: { marginTop: '10px' } }, 'Herramientas equipables: la que está "en la mano" es la que se usa en las acciones. Los objetos voluminosos (como una rueda) ocupan ambas manos.'),
    );
    return this.frame('🎒 Inventario', body, [h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')], 'narrow');
  }

  // ───────────────────────── Ajustes ─────────────────────────

  private settingsPanel(): HTMLElement {
    const g = this.game;
    const s = g.settings;
    const apply = () => {
      g.applySettings();
      this.ui.updateKeyLabels();
      this.ui.refreshHud();
    };
    const range = (label: string, val: number, min: number, max: number, step: number, set: (v: number) => void) => {
      const out = h('span', { style: { minWidth: '40px' } }, String(val));
      const r = h('input', { type: 'range', min, max, step, value: val }) as HTMLInputElement;
      r.addEventListener('input', () => {
        set(Number(r.value));
        out.textContent = r.value;
        apply();
      });
      return h('div', { class: 'field' }, h('label', null, label), r, out);
    };
    const check = (label: string, val: boolean, set: (v: boolean) => void) => {
      const c = h('input', { type: 'checkbox', ...(val ? { checked: true } : {}) }) as HTMLInputElement;
      c.addEventListener('change', () => {
        set(c.checked);
        apply();
      });
      return h('div', { class: 'field' }, h('label', null, label), c);
    };
    const select = <T extends string>(label: string, val: T, opts: [T, string][], set: (v: T) => void) => {
      const sel = h('select', null, opts.map(([v, l]) => h('option', { value: v, ...(v === val ? { selected: true } : {}) }, l))) as HTMLSelectElement;
      sel.addEventListener('change', () => {
        set(sel.value as T);
        apply();
      });
      return h('div', { class: 'field' }, h('label', null, label), sel);
    };
    const keys = h('div');
    const renderKeys = () => {
      clear(keys);
      for (const a of Object.keys(ACTION_LABEL) as ActionName[]) {
        const btn = h('button', { class: 'btn small' }, keyLabel(s.bindings[a]));
        btn.addEventListener('click', () => {
          btn.textContent = 'Presiona una tecla…';
          const onKey = (e: KeyboardEvent) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.code !== 'Escape') s.bindings[a] = e.code;
            window.removeEventListener('keydown', onKey, true);
            apply();
            renderKeys();
          };
          window.addEventListener('keydown', onKey, true);
        });
        keys.append(h('div', { class: 'kb-row' }, h('span', null, ACTION_LABEL[a]), btn));
      }
    };
    renderKeys();
    const hourBtns = h(
      'div',
      { class: 'row' },
      [
        [7, 'Amanecer'],
        [12, 'Mediodía'],
        [18.3, 'Atardecer'],
        [22, 'Noche'],
      ].map(([hr, l]) => h('button', { class: 'btn small', onclick: () => (g.hour = hr as number) }, l as string)),
    );
    return this.frame(
      '⚙ Ajustes y accesibilidad',
      [
        h('h3', null, 'Gráficos'),
        select('Calidad', s.quality, [['low', 'Baja (equipos modestos)'], ['medium', 'Media'], ['high', 'Alta']], (v) => (s.quality = v)),
        h('h3', null, 'Controles'),
        range('Sensibilidad del ratón', s.sensitivity, 0.3, 2.5, 0.1, (v) => (s.sensitivity = v)),
        check('Invertir eje vertical', s.invertY, (v) => (s.invertY = v)),
        check('Usar las herramientas con gestos (girar la llave, dar par). Desactívalo para elegir acciones con un clic.', s.gestures !== false, (v) => (s.gestures = v)),
        h('details', null, h('summary', { style: { cursor: 'pointer', margin: '6px 0' } }, 'Reasignar teclas'), keys, h('button', { class: 'btn small', style: { marginTop: '6px' }, onclick: () => ((s.bindings = { ...DEFAULT_BINDINGS }), apply(), renderKeys()) }, 'Restablecer teclas')),
        h('h3', null, 'Accesibilidad'),
        range('Tamaño del texto', s.textScale, 0.8, 1.6, 0.1, (v) => (s.textScale = v)),
        check('Alto contraste', s.highContrast, (v) => (s.highContrast = v)),
        check('Reducir movimiento (sin sacudidas ni animaciones de interfaz)', s.reduceMotion, (v) => (s.reduceMotion = v)),
        h('h3', null, 'Sonido'),
        range('Volumen de efectos', s.volume, 0, 1, 0.05, (v) => (s.volume = v)),
        range('Volumen de ambiente', s.ambience, 0, 1, 0.05, (v) => (s.ambience = v)),
        h('h3', null, 'Mundo'),
        range('Velocidad del tiempo (min de juego por segundo)', s.timeScale, 0, 10, 0.5, (v) => (s.timeScale = v)),
        hourBtns,
        h('h3', null, 'Aprendizaje'),
        select('Nivel de las explicaciones', s.level, [['básico', 'Básico'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']], (v) => (s.level = v)),
        check(`Usar IA si el servidor la tiene (${g.ai.available ? 'disponible: ' + g.ai.model : 'no configurada'})`, s.useAI, (v) => (s.useAI = v)),
        h('h3', null, 'Datos'),
        h('button', { class: 'btn small danger', onclick: () => confirm('¿Borrar la partida guardada en este navegador?') && (g.deleteSave(), this.ui.toast('Partida borrada.', 'warn')) }, 'Borrar partida guardada'),
      ],
      [h('button', { class: 'btn primary', onclick: () => this.close() }, 'Listo')],
      'narrow',
    );
  }

  private pausePanel(): HTMLElement {
    const g = this.game;
    return this.frame(
      '⏸ Pausa',
      h(
        'div',
        { class: 'list-actions' },
        h('button', { class: 'act-btn', onclick: () => this.close() }, '▶ Continuar'),
        h('button', { class: 'act-btn', onclick: () => (g.save(), this.close()) }, '💾 Guardar progreso'),
        h(
          'button',
          {
            class: 'act-btn',
            onclick: async () => {
              this.close();
              if (!(await g.continueGame())) this.ui.toast('No hay partida guardada.', 'warn');
            },
          },
          '📂 Cargar última partida guardada',
        ),
        h('button', { class: 'act-btn', onclick: () => this.open('settings') }, '⚙ Ajustes y accesibilidad'),
        h('button', { class: 'act-btn', onclick: () => this.open('help') }, '⌨ Controles'),
        h('button', { class: 'act-btn', onclick: () => this.open('about') }, 'ℹ Acerca de VITA y sus límites'),
        h('button', { class: 'act-btn', onclick: () => (g.save(true), this.close(), this.ui.showMenu()) }, '🏠 Guardar y salir al menú'),
      ),
      [],
      'narrow',
    );
  }

  private helpPanel(): HTMLElement {
    const b = this.game.settings.bindings;
    const row = (k: string, t: string) => h('div', null, h('span', { class: 'kbd' }, k), t);
    return this.frame(
      '⌨ Controles',
      [
        h(
          'div',
          { class: 'help-grid' },
          row(`${keyLabel(b.forward)} ${keyLabel(b.left)} ${keyLabel(b.back)} ${keyLabel(b.right)}`, 'Caminar'),
          row(keyLabel(b.run), 'Correr'),
          row(keyLabel(b.jump), 'Saltar'),
          row('Ratón', 'Arrastra para girar la cámara (rueda: zoom)'),
          row(keyLabel(b.interact), 'Interactuar / menú de acciones'),
          row(keyLabel(b.next), 'Siguiente objeto cercano'),
          row(keyLabel(b.whatIs), '¿Qué es esto? (Atlas)'),
          row(keyLabel(b.focus), 'Vista cercana (apunta con el ratón)'),
          row(keyLabel(b.view), 'Primera / tercera persona'),
          row(keyLabel(b.drop), 'Soltar objeto en la mano'),
          row('1–9', 'Equipar del inventario'),
          row(keyLabel(b.instructor), 'Instructor'),
          row(keyLabel(b.missions), 'Misiones'),
          row(keyLabel(b.map), 'Mapa'),
          row(keyLabel(b.progress), 'Progreso y habilidades'),
          row(keyLabel(b.atlas), 'Atlas del Saber'),
          row(keyLabel(b.generator), 'Generador de misiones'),
          row(keyLabel(b.inventory), 'Inventario'),
          row('Esc', 'Pausa / cerrar'),
        ),
        h('p', { class: 'muted', style: { marginTop: '12px' } }, 'Las teclas se pueden reasignar en Ajustes. En pantallas táctiles aparecen un joystick y botones.'),
      ],
      [h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')],
      'narrow',
    );
  }

  private aboutPanel(): HTMLElement {
    return this.frame(
      'ℹ Acerca de VITA',
      [
        h('p', null, 'VITA (Virtual Interactive Training Atlas) es una plataforma de aprendizaje práctico en 3D. Las reglas de cada simulación están programadas de forma explícita y probada; la IA solo explica, da pistas y propone misiones validadas.'),
        h('h3', null, 'Límites importantes'),
        h(
          'ul',
          null,
          h('li', null, 'Es una simulación educativa: no sustituye manuales de fabricantes, capacitación presencial ni certificaciones oficiales.'),
          h('li', null, 'El VITA-1 es un auto ficticio: puntos de elevación, presiones y pares reales varían.'),
          h('li', null, 'La cocina usa un modelo térmico simplificado y tiempo acelerado.'),
          h('li', null, 'La ciudad es una reinterpretación estilizada de Tampico y Ciudad Madero: no reproduce calles reales. Revisa el mapa para ver qué es aproximado y qué es ficticio.'),
          h('li', null, 'Los modelos 3D son procedurales (creados por código); algunos elementos necesitarán modelos más detallados en el futuro.'),
          h('li', null, 'Las insignias son marcas internas de progreso, no certificaciones profesionales.'),
        ),
        h('h3', null, 'Créditos'),
        h('p', { class: 'muted' }, 'Motor 3D: three.js (licencia MIT). Todo el arte, sonido y contenido de esta versión fue generado por código para VITA.'),
      ],
      [h('button', { class: 'btn primary', onclick: () => this.close() }, 'Cerrar')],
      'narrow',
    );
  }
}

export { POIS };
