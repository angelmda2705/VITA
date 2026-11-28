/**
 * Componentes reutilizables del motor de objetos.
 *
 * Cada función devuelve acciones declarativas (datos) que se combinan para formar
 * arquetipos. Así una puerta, un refrigerador y una cajuela comparten la lógica de
 * "abrir/cerrar", y una llave de cruz y un cuchillo comparten la de "recoger".
 */
import type { ActionDef, Cond, Effect } from '../sim/types';
import type { Registry } from '../sim/World';

export function examine(o: { label?: string; message: string; skill?: string; id?: string; visible?: Cond; emit?: string }): ActionDef {
  return {
    id: o.id ?? 'examine',
    label: o.label ?? 'Examinar',
    info: true,
    anim: 'inspect',
    visible: o.visible,
    effects: [
      { set: 'self', key: 'examined', value: true },
      { emit: o.emit ?? 'examined' },
    ],
    message: o.message,
    skill: o.skill,
  };
}

export function pickable(o: { label?: string; skill?: string; extraRequires?: Cond[]; id?: string; visible?: Cond; message?: string } = {}): ActionDef {
  return {
    id: o.id ?? 'pickup',
    label: o.label ?? 'Tomar {name}',
    visible: o.visible ?? { loc: 'self', t: ['world', 'slot', 'in'] },
    requires: [{ fn: 'reachable', err: 'procedure' }, { fn: 'canCarry', err: 'procedure' }, ...(o.extraRequires ?? [])],
    effects: [{ pickup: 'self' }],
    anim: 'pickup',
    sfx: 'pickup',
    duration: 0.45,
    message: o.message ?? 'Tomaste {name}.',
    skill: o.skill,
  };
}

/** Abrir / cerrar (y opcionalmente cerradura con llave). */
export function openable(o: {
  open?: string;
  close?: string;
  keyTag?: string;
  skill?: string;
  closeRequires?: Cond[];
  sfx?: string;
} = {}): ActionDef[] {
  const acts: ActionDef[] = [
    {
      id: 'open',
      label: o.open ?? 'Abrir {name}',
      visible: { st: 'self', key: 'open', eq: false },
      requires: [{ st: 'self', key: 'locked', ne: true, why: 'Está cerrado con llave.', err: 'procedure' }],
      effects: [{ set: 'self', key: 'open', value: true }],
      anim: 'push',
      sfx: o.sfx ?? 'open',
      duration: 0.4,
      message: '{name}: abierto.',
      skill: o.skill,
      info: !o.skill,
    },
    {
      id: 'close',
      label: o.close ?? 'Cerrar {name}',
      visible: { st: 'self', key: 'open', eq: true },
      requires: o.closeRequires,
      effects: [{ set: 'self', key: 'open', value: false }],
      anim: 'push',
      sfx: 'close',
      duration: 0.4,
      message: '{name}: cerrado.',
      skill: o.skill,
      info: !o.skill && !o.closeRequires,
    },
  ];
  if (o.keyTag) {
    acts.push({
      id: 'unlock',
      label: 'Quitar seguro',
      visible: { st: 'self', key: 'locked', eq: true },
      requires: [{ has: o.keyTag, why: 'Necesitas la llave correcta.', err: 'tool' }],
      effects: [{ set: 'self', key: 'locked', value: false }],
      anim: 'use',
      sfx: 'unlock',
      message: 'Seguro retirado.',
    });
  }
  return acts;
}

/** Guardar el objeto de la mano en un contenedor que acepta ciertas etiquetas. */
export function storable(o: { label?: string; accepts: string[]; needsOpen?: boolean; skill?: string }): ActionDef {
  const vis: Cond[] = [{ any: o.accepts.map((t) => ({ equipped: t }) as Cond) }];
  if (o.needsOpen) vis.push({ st: 'self', key: 'open', eq: true });
  return {
    id: 'store',
    label: o.label ?? 'Guardar {held} aquí',
    visible: { all: vis },
    effects: [{ storeEquippedIn: 'self' }],
    anim: 'place',
    sfx: 'place',
    duration: 0.4,
    message: 'Guardaste el objeto en {name}.',
    skill: o.skill,
  };
}

/** Zócalo: colocar el objeto equipado en una posición precisa. */
export function socketPlace(o: { label: string; tag: string; requires?: Cond[]; effects?: Effect[]; skill?: string; message?: string }): ActionDef {
  return {
    id: 'place',
    label: o.label,
    visible: { all: [{ slotted: 'self', empty: true }, { equipped: o.tag }] },
    requires: o.requires,
    effects: [{ placeEquippedIn: 'self' }, ...(o.effects ?? [])],
    anim: 'place',
    sfx: 'place',
    duration: 0.5,
    message: o.message ?? 'Colocado.',
    skill: o.skill,
  };
}

export function talk(o: { label?: string } = {}): ActionDef {
  return {
    id: 'talk',
    label: o.label ?? 'Hablar con {name}',
    info: true,
    anim: 'talk',
    effects: [{ emit: 'talk' }],
    message: '{name} te saluda.',
  };
}

/** Predicados y efectos genéricos que usan los componentes. */
export function registerCommon(reg: Registry): void {
  reg.cond('reachable', (w, self) => {
    const l = self.loc;
    if (l.t === 'in') {
      const box = w.get(l.box);
      if (box && 'open' in box.state && box.state.open === false) return { ok: false, why: `Primero abre ${box.name}.` };
    }
    if (l.t === 'slot') {
      const s = w.get(l.slot);
      const contId = s?.params.container;
      const cont = contId ? w.get(contId) : undefined;
      if (cont && cont.state.open === false) return { ok: false, why: `Primero abre ${cont.name}.` };
    }
    return { ok: true };
  });

  reg.cond('canCarry', (w, self) => {
    const a = w.archOf(self);
    const b = w.carryingBulky();
    if (b && b.id !== self.id) {
      return { ok: false, why: `Tienes las manos ocupadas con ${b.name}. Suéltalo (tecla G) o guárdalo primero.` };
    }
    if (a.bulky && w.inventory.length >= 6) return { ok: false, why: 'Llevas demasiadas cosas.' };
    if (w.inventory.length >= 9) return { ok: false, why: 'Tu inventario está lleno (9 objetos). Guarda o suelta algo.' };
    return { ok: true };
  });

  /** Todas las instancias con una etiqueta están guardadas en su contenedor "home". */
  reg.cond('allHome', (w, _self, args) => {
    const tag = String(args.tag);
    const missing = w.withTag(tag).filter((i) => {
      const home = i.params.home;
      if (!home) return false;
      if (i.loc.t === 'in') return i.loc.box !== home;
      if (i.loc.t === 'slot') return i.loc.slot !== home;
      return true;
    });
    if (missing.length === 0) return { ok: true };
    return { ok: false, why: `Falta guardar: ${missing.map((m) => m.name).join(', ')}.` };
  });

  /** El jugador tiene las manos limpias (higiene). */
  reg.cond('handsClean', (w) => {
    const p = w.get('player');
    return p?.state.handsClean ? { ok: true } : { ok: false, why: 'Lávate las manos con agua y jabón antes de manipular alimentos.', err: 'hygiene' };
  });

  reg.effect('travel', (w, self, args) => {
    w.emit({ type: 'travel', obj: self.id, data: { to: args.to ?? null, spawn: args.spawn ?? null } });
  });
}
