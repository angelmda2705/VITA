/**
 * Súper del Golfo: compras con presupuesto. Precios ficticios para practicar.
 */
import type { Archetype, Instance, StateMap } from '../sim/types';
import type { Registry, World } from '../sim/World';
import { examine } from './components';

export const BUDGET = 150;
export const EGGS_NEEDED = 8;

export interface BasketRating {
  quality: number;
  label: string;
  notes: string[];
}

/** Evalúa la canasta pagada (reglas explícitas). */
export function rateBasket(items: Instance[]): BasketRating {
  const notes: string[] = [];
  let q = 100;
  const cats = new Set(items.map((i) => String(i.state.cat)));
  for (const [cat, name] of [
    ['egg', 'huevo'],
    ['tomato', 'jitomate'],
    ['onion', 'cebolla'],
    ['chile', 'chile serrano'],
    ['oil', 'aceite'],
  ]) {
    if (!cats.has(cat)) {
      q -= 20;
      notes.push(`Faltó ${name} de la lista.`);
    }
  }
  const eggs = items.filter((i) => i.state.cat === 'egg').reduce((a, i) => a + Number(i.state.qty), 0);
  if (cats.has('egg') && eggs < EGGS_NEEDED) {
    q -= 20;
    notes.push(`Solo compraste ${eggs} huevos: para 4 personas necesitas ${EGGS_NEEDED}.`);
  }
  const eggUnit = items.filter((i) => i.state.cat === 'egg').map((i) => Number(i.state.price) / Number(i.state.qty));
  if (eggUnit.length && Math.max(...eggUnit) > 4.5 + 0.01) {
    q -= 10;
    notes.push('Había huevo con mejor precio unitario ($4.50 por pieza en el paquete de 12).');
  }
  if (items.some((i) => i.state.quality === 'bad')) {
    q -= 15;
    notes.push('Elegiste producto magullado: más barato, pero se echa a perder rápido y se desperdicia.');
  }
  const extras = items.filter((i) => i.state.cat === 'extra');
  if (extras.length) {
    q -= 10 * extras.length;
    notes.push(`Compraste cosas fuera de la lista: ${extras.map((e) => e.name).join(', ')}.`);
  }
  const total = items.reduce((a, i) => a + Number(i.state.price), 0);
  notes.unshift(`Total pagado: $${total} de $${BUDGET} (sobran $${BUDGET - total}).`);
  q = Math.max(0, Math.min(100, q));
  return { quality: q, label: q >= 85 ? 'Compra excelente' : q >= 70 ? 'Buena compra' : q >= 50 ? 'Compra aceptable' : 'Compra por mejorar', notes };
}

export const marketArchetypes: Archetype[] = [
  {
    id: 'product',
    name: 'Producto',
    description: 'Producto del súper.',
    tags: ['product'],
    model: 'product',
    knowledge: 'presupuesto',
    initial: { price: 0, qty: 1, unit: '', cat: 'extra', quality: 'ok', examined: false },
    status: (s) => `$${s.price} · ${s.unit}${s.quality === 'bad' ? ' · magullado' : ''}`,
    actions: [
      examine({ label: 'Leer la etiqueta de precio', message: '{name}: ${state:price}. Precio unitario: {state:unit}.', skill: 'compras.comparacion' }),
      {
        id: 'to_cart',
        label: 'Poner en el carrito',
        visible: { not: { fn: 'inCart' } },
        effects: [{ fx: 'toCart' }],
        anim: 'pickup',
        sfx: 'pickup',
        message: '{name} al carrito.',
        skill: 'compras.planeacion',
      },
      {
        id: 'return',
        label: 'Regresar al anaquel',
        visible: { fn: 'inCart' },
        requires: [{ st: '$register', key: 'paid', eq: false, why: 'Ya pagaste: para devolverlo tendrías que ir a atención a clientes.', err: 'procedure' }],
        effects: [{ fx: 'toShelf' }],
        anim: 'place',
        sfx: 'place',
        message: '{name} de vuelta al anaquel.',
        skill: 'compras.presupuesto',
      },
    ],
  },
  {
    id: 'shelf',
    name: 'Anaquel',
    description: 'Anaquel de productos.',
    tags: ['container', 'shelf'],
    model: 'shelf',
    accepts: [],
    initial: {},
    actions: [],
  },
  {
    id: 'cart',
    name: 'Carrito',
    description: 'Carrito del súper.',
    tags: ['container', 'cart'],
    model: 'cart',
    knowledge: 'presupuesto',
    systems: ['cart_total'],
    accepts: [],
    initial: { total: 0, count: 0 },
    status: (s) => `${s.count} producto(s) · Total: $${s.total} de $${BUDGET}`,
    actions: [examine({ label: 'Revisar el carrito', message: 'Llevas {state:count} producto(s). Total: ${state:total}. Presupuesto: $150.', skill: 'compras.presupuesto' })],
  },
  {
    id: 'shopping_list',
    name: 'Lista del mandado',
    description: 'Lista para preparar huevos a la mexicana para 4 personas.',
    tags: ['list'],
    model: 'shopping_list',
    knowledge: 'presupuesto',
    initial: { examined: false },
    actions: [
      examine({
        label: 'Leer la lista',
        message: 'Huevos a la mexicana para 4: 8 huevos · 4 jitomates · 1 cebolla · chiles serranos · aceite. (La sal ya la tienes en casa.) Presupuesto: $150.',
        skill: 'compras.planeacion',
      }),
    ],
  },
  {
    id: 'register',
    name: 'Caja registradora',
    description: 'Caja para pagar.',
    tags: ['register'],
    model: 'register',
    knowledge: 'presupuesto',
    initial: { paid: false, total: 0, change: 0, quality: 0, verdict: '' },
    status: (s) => (s.paid ? `Pagado: $${s.total} · cambio $${s.change}` : 'Caja abierta'),
    actions: [
      {
        id: 'pay',
        label: 'Pagar',
        visible: { st: 'self', key: 'paid', eq: false },
        requires: [
          { fn: 'cartNotEmpty', err: 'procedure' },
          { fn: 'withinBudget', err: 'procedure' },
        ],
        effects: [{ fx: 'pay' }],
        anim: 'use',
        sfx: 'beep',
        message: 'Pagaste ${state:total} con $150. Cambio: ${state:change}. {state:verdict}',
        skill: 'compras.presupuesto',
      },
    ],
  },
];

function cartItems(w: World, cartId: string): Instance[] {
  return [...w.instances.values()].filter((i) => i.loc.t === 'in' && i.loc.box === cartId);
}

export function registerMarket(reg: Registry): void {
  for (const a of marketArchetypes) reg.arch(a);
  reg.cond('inCart', (w, self) => (self.loc.t === 'in' && self.loc.box === self.params.cart ? { ok: true } : { ok: false }));
  reg.effect('toCart', (w, self) => w.moveTo(self, { t: 'in', box: self.params.cart }));
  reg.effect('toShelf', (w, self) => w.moveTo(self, { t: 'in', box: self.params.home }));
  reg.system('cart_total', (w, cart) => {
    const items = cartItems(w, cart.id);
    w.setState(cart, 'total', items.reduce((a, i) => a + Number(i.state.price), 0));
    w.setState(cart, 'count', items.length);
  });
  /** El carrito contiene al menos `qty` unidades de una categoría. */
  reg.cond('cartHas', (w, _self, args) => {
    const n = cartItems(w, String(args.cart))
      .filter((i) => i.state.cat === args.cat)
      .reduce((a, i) => a + Number(i.state.qty), 0);
    return n >= Number(args.qty ?? 1) ? { ok: true } : { ok: false };
  });
  reg.cond('cartNotEmpty', (w, reg0) => (cartItems(w, reg0.params.cart).length ? { ok: true } : { ok: false, why: 'El carrito está vacío.' }));
  reg.cond('withinBudget', (w, reg0) => {
    const total = cartItems(w, reg0.params.cart).reduce((a, i) => a + Number(i.state.price), 0);
    return total <= BUDGET ? { ok: true } : { ok: false, why: `No alcanza: el total es $${total} y tienes $${BUDGET}. Regresa algo al anaquel o elige opciones con mejor precio.` };
  });
  reg.effect('pay', (w, register) => {
    const items = cartItems(w, register.params.cart);
    const r = rateBasket(items);
    const total = items.reduce((a, i) => a + Number(i.state.price), 0);
    const st: StateMap = { paid: true, total, change: BUDGET - total, quality: r.quality, verdict: `${r.label} (${r.quality}/100).` };
    for (const [k, v] of Object.entries(st)) w.setState(register, k, v);
    w.setState(register, 'notes', r.notes.join(' | '));
    w.emit({ type: 'paid', obj: register.id });
  });
}
