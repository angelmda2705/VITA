type Child = Node | string | number | null | undefined | false | Child[];

/** Crea un elemento DOM de forma declarativa (sin innerHTML con datos del usuario). */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> | null = null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = String(v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k === 'html') el.innerHTML = String(v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el: Node, children: Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el: HTMLElement): HTMLElement {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

/** Texto con **negritas** sencillas y saltos de línea, de forma segura. */
export function rich(text: string): HTMLElement {
  const wrap = h('div');
  for (const [i, line] of text.split('\n').entries()) {
    if (i) wrap.appendChild(h('br'));
    const parts = line.split(/\*\*(.+?)\*\*/g);
    parts.forEach((p, k) => wrap.appendChild(k % 2 ? h('b', null, p) : document.createTextNode(p)));
  }
  return wrap;
}

export const ICONS: Record<string, string> = {
  lug_wrench: '🔧',
  jack: '🛠️',
  gauge: '⏲️',
  chock: '🔺',
  wheel: '🛞',
  gloves: '🧤',
  knife: '🔪',
  egg: '🥚',
  tomato: '🍅',
  onion: '🧅',
  chile: '🌶️',
  bowl: '🥣',
  pan: '🍳',
  pot: '🍲',
  plate: '🍽️',
  salt: '🧂',
  oil: '🫒',
  measure_spoon: '🥄',
  whisk: '🥢',
  spatula: '🥄',
  sponge: '🧽',
};

export function iconFor(tags: string[], kind?: string): string {
  if (kind && ICONS[kind]) return ICONS[kind];
  for (const t of tags) if (ICONS[t]) return ICONS[t];
  return '📦';
}

export function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m ? `${m} min ${s} s` : `${s} s`;
}

export function fmtHour(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
