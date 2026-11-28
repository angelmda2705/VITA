import type {
  ActionDef,
  ActionResult,
  Archetype,
  AvailableAction,
  ChoiceDef,
  Cond,
  CondResult,
  Effect,
  GameEvent,
  GuardVerdict,
  Instance,
  InstanceDef,
  Loc,
  LogEntry,
  Mistake,
  MistakeType,
  StateMap,
  V,
  ValueExpr,
} from './types';

export type SystemFn = (w: World, inst: Instance, dt: number) => void;
export type CondFn = (w: World, self: Instance, args: Record<string, V>) => CondResult;
export type FxFn = (w: World, self: Instance, args: Record<string, V>) => void;

/** Biblioteca de arquetipos, sistemas continuos, predicados y efectos con nombre. */
export class Registry {
  readonly archetypes = new Map<string, Archetype>();
  readonly systems = new Map<string, SystemFn>();
  readonly conds = new Map<string, CondFn>();
  readonly fx = new Map<string, FxFn>();

  arch(a: Archetype): this {
    if (this.archetypes.has(a.id)) throw new Error(`Arquetipo duplicado: ${a.id}`);
    const ids = new Set<string>();
    for (const act of a.actions) {
      if (ids.has(act.id)) throw new Error(`Acción duplicada ${act.id} en ${a.id}`);
      ids.add(act.id);
    }
    this.archetypes.set(a.id, a);
    return this;
  }
  system(id: string, fn: SystemFn): this {
    this.systems.set(id, fn);
    return this;
  }
  cond(id: string, fn: CondFn): this {
    this.conds.set(id, fn);
    return this;
  }
  effect(id: string, fn: FxFn): this {
    this.fx.set(id, fn);
    return this;
  }
  get(id: string): Archetype {
    const a = this.archetypes.get(id);
    if (!a) throw new Error(`Arquetipo desconocido: ${id}`);
    return a;
  }
}

export type GuardHook = (w: World, inst: Instance, action: ActionDef) => GuardVerdict;

export interface WorldSnapshot {
  time: number;
  instances: Instance[];
  inventory: string[];
  equipped: string | null;
  log: LogEntry[];
  logN: number;
}

const SEVERITY: Record<MistakeType, 1 | 2 | 3> = {
  safety: 3,
  hygiene: 2,
  order: 2,
  physics: 2,
  tool: 1,
  procedure: 1,
  identification: 1,
  concept: 1,
};

const MAX_LOG = 4000;

export class World {
  readonly instances = new Map<string, Instance>();
  /** Definiciones originales, para reiniciar escenarios y repetir misiones. */
  readonly defs = new Map<string, InstanceDef>();
  inventory: string[] = [];
  equipped: string | null = null;
  time = 0;
  log: LogEntry[] = [];
  private logN = 0;
  guard: GuardHook | null = null;
  /** Instancias modificadas desde la última sincronización con la vista. */
  readonly dirty = new Set<string>();
  private listeners = new Set<(e: GameEvent) => void>();

  constructor(readonly reg: Registry) {}

  // ───────────────────────── instancias ─────────────────────────

  add(def: InstanceDef): Instance {
    const a = this.reg.get(def.arch);
    if (this.instances.has(def.id)) throw new Error(`Instancia duplicada: ${def.id}`);
    this.defs.set(def.id, structuredClone(def));
    const inst = this.materialize(def, a);
    this.instances.set(inst.id, inst);
    if (inst.loc.t === 'inv') this.inventory.push(inst.id);
    if (inst.loc.t === 'slot') {
      const sock = this.instances.get(inst.loc.slot);
      if (sock) sock.state.occupant = inst.id;
    }
    // Si un zócalo se crea después de su ocupante.
    for (const other of this.instances.values()) {
      if (other.loc.t === 'slot' && other.loc.slot === inst.id) inst.state.occupant = other.id;
    }
    this.dirty.add(inst.id);
    return inst;
  }

  addAll(defs: InstanceDef[]): void {
    for (const d of defs) this.add(d);
  }

  private materialize(def: InstanceDef, a: Archetype): Instance {
    const state: StateMap = { ...structuredClone(a.initial), ...structuredClone(def.state ?? {}) };
    if (a.accepts && !('occupant' in state)) state.occupant = null;
    return {
      id: def.id,
      arch: def.arch,
      name: def.name ?? a.name,
      tags: [...new Set([...a.tags, ...(def.tags ?? [])])],
      state,
      loc: structuredClone(def.loc),
      params: { ...(def.params ?? {}) },
    };
  }

  /** Restaura un conjunto de instancias a su definición original (para repetir misiones). */
  reset(ids: string[], overrides: Record<string, StateMap> = {}): void {
    const set = new Set(ids);
    this.inventory = this.inventory.filter((id) => !set.has(id));
    if (this.equipped && set.has(this.equipped)) this.equipped = this.inventory[0] ?? null;
    for (const id of ids) {
      const def = this.defs.get(id);
      if (!def) continue;
      const inst = this.materialize(def, this.reg.get(def.arch));
      Object.assign(inst.state, overrides[id] ?? {});
      this.instances.set(id, inst);
      if (inst.loc.t === 'inv') this.inventory.push(id);
      this.dirty.add(id);
    }
    // Recalcular ocupantes de zócalos.
    for (const inst of this.instances.values()) {
      if (set.has(inst.id) && this.reg.get(inst.arch).accepts) inst.state.occupant = null;
    }
    for (const inst of this.instances.values()) {
      if (inst.loc.t === 'slot') {
        const sock = this.instances.get(inst.loc.slot);
        if (sock && (set.has(sock.id) || set.has(inst.id))) sock.state.occupant = inst.id;
      }
    }
  }

  get(id: string): Instance | undefined {
    return this.instances.get(id);
  }

  must(id: string): Instance {
    const i = this.instances.get(id);
    if (!i) throw new Error(`No existe la instancia ${id}`);
    return i;
  }

  archOf(inst: Instance): Archetype {
    return this.reg.get(inst.arch);
  }

  withTag(tag: string): Instance[] {
    const out: Instance[] = [];
    for (const i of this.instances.values()) if (i.tags.includes(tag)) out.push(i);
    return out;
  }

  /** Escena en la que se encuentra físicamente una instancia (siguiendo zócalos y contenedores). */
  sceneOf(inst: Instance, depth = 0): string | null {
    if (depth > 8) return null;
    const l = inst.loc;
    if (l.t === 'world') return l.scene;
    if (l.t === 'inv') return (this.get('player')?.state.scene as string) ?? null;
    if (l.t === 'slot') {
      const s = this.get(l.slot);
      return s ? this.sceneOf(s, depth + 1) : null;
    }
    if (l.t === 'in') {
      const b = this.get(l.box);
      return b ? this.sceneOf(b, depth + 1) : null;
    }
    return null;
  }

  setState(target: Instance | string, key: string, value: V): void {
    const inst = typeof target === 'string' ? this.must(target) : target;
    if (inst.state[key] === value) return;
    inst.state[key] = value;
    this.dirty.add(inst.id);
  }

  held(): Instance | undefined {
    return this.equipped ? this.instances.get(this.equipped) : undefined;
  }

  // ───────────────────────── eventos ─────────────────────────

  on(fn: (e: GameEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(e: GameEvent): void {
    for (const fn of this.listeners) fn(e);
  }

  // ───────────────────────── referencias y valores ─────────────────────────

  resolve(ref: string, self: Instance): Instance | undefined {
    if (ref === 'self') return self;
    if (ref === 'player') return this.instances.get('player');
    if (ref === 'held') return this.held();
    if (ref.startsWith('$')) {
      const id = self.params[ref.slice(1)];
      return id ? this.instances.get(id) : undefined;
    }
    return this.instances.get(ref);
  }

  value(expr: ValueExpr, self: Instance): V {
    if (expr !== null && typeof expr === 'object') {
      if ('param' in expr) {
        const raw = self.params[expr.param];
        if (raw === undefined) return null;
        const n = Number(raw);
        return raw.trim() !== '' && Number.isFinite(n) ? n : raw;
      }
      if ('stateOf' in expr) {
        const t = this.resolve(expr.stateOf, self);
        return t ? (t.state[expr.key] ?? null) : null;
      }
      if ('input' in expr) return this.input ?? expr.fallback;
    }
    return expr as V;
  }

  // ───────────────────────── condiciones ─────────────────────────

  check(c: Cond, self: Instance): CondResult {
    const fail = (why?: string, err?: MistakeType): CondResult => ({
      ok: false,
      why: why ?? c.why,
      err: err ?? c.err,
    });

    if ('all' in c) {
      for (const sub of c.all) {
        const r = this.check(sub, self);
        if (!r.ok) return fail(r.why ?? c.why, r.err ?? c.err);
      }
      return { ok: true };
    }
    if ('any' in c) {
      let first: CondResult | null = null;
      for (const sub of c.any) {
        const r = this.check(sub, self);
        if (r.ok) return { ok: true };
        first ??= r;
      }
      return fail(c.why ?? first?.why, c.err ?? first?.err);
    }
    if ('not' in c) {
      return this.check(c.not, self).ok ? fail() : { ok: true };
    }
    if ('st' in c) {
      const t = this.resolve(c.st, self);
      if (!t) return fail(c.why ?? 'El objeto necesario no está disponible.');
      const v = t.state[c.key] ?? null;
      if (c.eq !== undefined && v !== c.eq) return fail();
      if (c.ne !== undefined && v === c.ne) return fail();
      if (c.in !== undefined && !c.in.includes(v)) return fail();
      if (c.gte !== undefined && !(typeof v === 'number' && v >= c.gte)) return fail();
      if (c.lte !== undefined && !(typeof v === 'number' && v <= c.lte)) return fail();
      if (c.gt !== undefined && !(typeof v === 'number' && v > c.gt)) return fail();
      if (c.lt !== undefined && !(typeof v === 'number' && v < c.lt)) return fail();
      return { ok: true };
    }
    if ('equipped' in c) {
      const h = this.held();
      return h && h.tags.includes(c.equipped) ? { ok: true } : fail(c.why ?? `Necesitas tener en la mano: ${c.equipped}.`, c.err ?? 'tool');
    }
    if ('has' in c) {
      const ok = this.inventory.some((id) => this.instances.get(id)?.tags.includes(c.has));
      return ok ? { ok: true } : fail(c.why ?? `Necesitas llevar: ${c.has}.`, c.err ?? 'tool');
    }
    if ('loc' in c) {
      const t = this.resolve(c.loc, self);
      const kinds = Array.isArray(c.t) ? c.t : [c.t];
      return t && kinds.includes(t.loc.t) ? { ok: true } : fail();
    }
    if ('slotted' in c) {
      const s = this.resolve(c.slotted, self);
      if (!s) return fail();
      const occId = s.state.occupant as string | null;
      const occ = occId ? this.instances.get(occId) : undefined;
      if (c.empty) return occ ? fail() : { ok: true };
      if (!occ) return fail();
      if (c.tag && !occ.tags.includes(c.tag)) return fail();
      return { ok: true };
    }
    if ('inSlotTagged' in c) {
      const t = this.resolve(c.inSlotTagged, self);
      if (!t || t.loc.t !== 'slot') return fail();
      const s = this.instances.get(t.loc.slot);
      return s && s.tags.includes(c.tag) ? { ok: true } : fail();
    }
    if ('count' in c) {
      let n = 0;
      for (const i of this.withTag(c.count.tag)) {
        const v = i.state[c.count.key] ?? null;
        if (c.count.eq !== undefined && v !== c.count.eq) continue;
        if (c.count.in !== undefined && !c.count.in.includes(v)) continue;
        n++;
      }
      if (c.gte !== undefined && n < c.gte) return fail();
      if (c.lte !== undefined && n > c.lte) return fail();
      if (c.eqN !== undefined && n !== c.eqN) return fail();
      return { ok: true };
    }
    if ('fn' in c) {
      const fn = this.reg.conds.get(c.fn);
      if (!fn) throw new Error(`Predicado desconocido: ${c.fn}`);
      const args: Record<string, V> = {};
      for (const [k, e] of Object.entries(c.args ?? {})) args[k] = this.value(e, self);
      const r = fn(this, self, args);
      return r.ok ? r : fail(r.why ?? c.why, r.err ?? c.err);
    }
    throw new Error('Condición mal formada: ' + JSON.stringify(c));
  }

  // ───────────────────────── acciones ─────────────────────────

  label(text: string, self: Instance): string {
    return text
      .replace(/\{name\}/g, self.name)
      .replace(/\{held\}/g, this.held()?.name ?? 'objeto')
      .replace(/\{state:(\w+)\}/g, (_, k) => String(self.state[k] ?? ''));
  }

  isVisible(inst: Instance, def: ActionDef): boolean {
    return !def.visible || this.check(def.visible, inst).ok;
  }

  /** Acciones visibles en el estado actual, con indicación de si sus requisitos se cumplen. */
  actionsFor(id: string): AvailableAction[] {
    const inst = this.instances.get(id);
    if (!inst) return [];
    const out: AvailableAction[] = [];
    for (const def of this.archOf(inst).actions) {
      if (!this.isVisible(inst, def)) continue;
      const req = this.checkRequires(inst, def);
      out.push({ def: { ...def, label: this.label(def.label, inst) }, enabled: req.ok, why: req.why, err: req.err });
    }
    return out;
  }

  checkRequires(inst: Instance, def: ActionDef): CondResult {
    for (const c of def.requires ?? []) {
      const r = this.check(c, inst);
      if (!r.ok) return { ok: false, why: r.why ?? 'No se cumplen las condiciones para esta acción.', err: r.err ?? 'procedure' };
    }
    return { ok: true };
  }

  /** Medición del gesto de la acción en curso (null si se hizo sin gesto). */
  input: number | null = null;

  perform(id: string, actionId: string, opts: { choice?: string; input?: number } = {}): ActionResult {
    this.input = typeof opts.input === 'number' && Number.isFinite(opts.input) ? opts.input : null;
    try {
      return this.performInner(id, actionId, opts);
    } finally {
      this.input = null;
    }
  }

  private performInner(id: string, actionId: string, opts: { choice?: string; input?: number }): ActionResult {
    const inst = this.instances.get(id);
    if (!inst) return { ok: false, code: 'invalid', message: `No existe el objeto ${id}.`, events: [] };
    const def = this.archOf(inst).actions.find((a) => a.id === actionId);
    if (!def) return { ok: false, code: 'invalid', message: `${inst.name} no admite la acción "${actionId}".`, events: [] };
    if (!this.isVisible(inst, def)) {
      return { ok: false, code: 'invalid', message: `Esa acción no tiene sentido en el estado actual de ${inst.name}.`, events: [] };
    }

    const label = this.label(def.label, inst);

    // 1) Guardias de la actividad (seguridad / procedimiento).
    if (this.guard && !def.info) {
      const g = this.guard(this, inst, def);
      if (g.block && g.guard) {
        const mistake = this.mistake(g.guard.type, g.message ?? g.guard.message);
        return this.finish(inst, def, label, false, 'guard', mistake.message, mistake, []);
      }
    }

    // 2) Reglas físicas / mecánicas del objeto.
    const req = this.checkRequires(inst, def);
    if (!req.ok) {
      const mistake = def.info ? undefined : this.mistake(req.err ?? 'procedure', req.why!);
      return this.finish(inst, def, label, false, 'blocked', req.why!, mistake, []);
    }

    // 3) Decisiones / identificación.
    let extra: Effect[] = [];
    let message: string | null = null;
    let choiceId: string | undefined;
    if (def.choice) {
      if (!opts.choice) {
        return { ok: false, code: 'needs_choice', message: def.choice.question, events: [], choice: this.choiceFor(def.choice) };
      }
      const opt = def.choice.options.find((o) => o.id === opts.choice);
      if (!opt) return { ok: false, code: 'invalid', message: 'Opción no válida.', events: [] };
      choiceId = opt.id;
      if (!opt.correct) {
        const mistake = this.mistake(def.choice.kind === 'identify' ? 'identification' : 'concept', opt.feedback);
        return this.finish(inst, def, label, false, 'wrong_choice', opt.feedback, mistake, [], choiceId);
      }
      extra = opt.effects ?? [];
      message = opt.feedback;
    }

    const events: GameEvent[] = [];
    for (const e of [...extra, ...(def.effects ?? [])]) this.apply(e, inst, events);
    // El mensaje se compone después de los efectos para reflejar el estado resultante.
    message ??= def.message ? this.label(def.message, inst) : `${label}: hecho.`;
    return this.finish(inst, def, label, true, 'ok', message, undefined, events, choiceId);
  }

  private choiceFor(c: ChoiceDef): ChoiceDef {
    return c;
  }

  private mistake(type: MistakeType, message: string): Mistake {
    return { type, severity: SEVERITY[type], message };
  }

  private finish(
    inst: Instance,
    def: ActionDef,
    label: string,
    ok: boolean,
    code: LogEntry['code'],
    message: string,
    mistake: Mistake | undefined,
    events: GameEvent[],
    choice?: string,
  ): ActionResult {
    const entry: LogEntry = {
      n: ++this.logN,
      t: Math.round(this.time * 100) / 100,
      obj: inst.id,
      arch: inst.arch,
      action: def.id,
      ok,
      code,
      msg: message,
      skill: def.skill,
    };
    if (choice) entry.choice = choice;
    if (mistake) entry.mistake = mistake;
    if (def.info) entry.info = true;
    this.log.push(entry);
    if (this.log.length > MAX_LOG) this.log.splice(0, this.log.length - MAX_LOG);

    const ev: GameEvent = { type: ok ? 'action' : code, obj: inst.id, action: def.id, data: { label, message } };
    this.emit(ev);
    for (const e of events) this.emit(e);
    return { ok, code, message, mistake, events: [ev, ...events] };
  }

  // ───────────────────────── efectos ─────────────────────────

  apply(e: Effect, self: Instance, events: GameEvent[]): void {
    if ('set' in e) {
      const t = this.resolve(e.set, self);
      if (t) this.setState(t, e.key, this.value(e.value, self));
      return;
    }
    if ('inc' in e) {
      const t = this.resolve(e.inc, self);
      if (!t) return;
      let v = Number(t.state[e.key] ?? 0) + e.by;
      if (e.min !== undefined) v = Math.max(e.min, v);
      if (e.max !== undefined) v = Math.min(e.max, v);
      this.setState(t, e.key, Math.round(v * 1000) / 1000);
      return;
    }
    if ('setTag' in e) {
      for (const i of this.withTag(e.setTag)) this.setState(i, e.key, this.value(e.value, self));
      return;
    }
    if ('pickup' in e) {
      const t = this.resolve(e.pickup, self);
      if (t) this.pickup(t);
      return;
    }
    if ('placeEquippedIn' in e) {
      const sock = this.resolve(e.placeEquippedIn, self);
      const h = this.held();
      if (sock && h) this.moveTo(h, { t: 'slot', slot: sock.id });
      return;
    }
    if ('storeEquippedIn' in e) {
      const box = this.resolve(e.storeEquippedIn, self);
      const h = this.held();
      if (box && h) this.moveTo(h, { t: 'in', box: box.id });
      return;
    }
    if ('consumeEquipped' in e) {
      const h = this.held();
      if (h) this.moveTo(h, { t: 'gone' });
      return;
    }
    if ('relocate' in e) {
      const t = this.resolve(e.relocate, self);
      if (t) this.moveTo(t, e.loc);
      return;
    }
    if ('emit' in e) {
      events.push({ type: e.emit, obj: self.id, data: e.data });
      return;
    }
    if ('fx' in e) {
      const fn = this.reg.fx.get(e.fx);
      if (!fn) throw new Error(`Efecto desconocido: ${e.fx}`);
      const args: Record<string, V> = {};
      for (const [k, x] of Object.entries(e.args ?? {})) args[k] = this.value(x, self);
      fn(this, self, args);
      return;
    }
  }

  /** Mueve una instancia manteniendo coherentes inventario y zócalos. */
  moveTo(inst: Instance, loc: Loc): void {
    const prev = inst.loc;
    if (prev.t === 'slot') {
      const s = this.instances.get(prev.slot);
      if (s && s.state.occupant === inst.id) this.setState(s, 'occupant', null);
    }
    if (prev.t === 'inv') {
      this.inventory = this.inventory.filter((x) => x !== inst.id);
      if (this.equipped === inst.id) this.equipped = null;
    }
    inst.loc = structuredClone(loc);
    if (loc.t === 'slot') {
      const s = this.instances.get(loc.slot);
      if (s) this.setState(s, 'occupant', inst.id);
    }
    if (loc.t === 'inv' && !this.inventory.includes(inst.id)) this.inventory.push(inst.id);
    this.dirty.add(inst.id);
    this.dirty.add('player');
  }

  pickup(inst: Instance): void {
    this.moveTo(inst, { t: 'inv' });
    this.equipped = inst.id;
  }

  // ───────────────────────── inventario ─────────────────────────

  equip(id: string | null): boolean {
    if (id === null) {
      this.equipped = null;
      this.dirty.add('player');
      return true;
    }
    if (!this.inventory.includes(id)) return false;
    // Un objeto voluminoso ocupa ambas manos: no se puede cambiar sin soltarlo.
    const h = this.held();
    if (h && this.archOf(h).bulky && h.id !== id) return false;
    this.equipped = id;
    this.dirty.add('player');
    return true;
  }

  carryingBulky(): Instance | undefined {
    for (const id of this.inventory) {
      const i = this.instances.get(id);
      if (i && this.archOf(i).bulky) return i;
    }
    return undefined;
  }

  /** Suelta el objeto en la mano en una posición del mundo. */
  drop(scene: string, p: [number, number, number], r = 0): Instance | undefined {
    const h = this.held();
    if (!h) return undefined;
    this.moveTo(h, { t: 'world', scene, p, r });
    this.equipped = this.inventory[this.inventory.length - 1] ?? null;
    this.emit({ type: 'drop', obj: h.id });
    return h;
  }

  // ───────────────────────── simulación continua ─────────────────────────

  tick(dt: number): void {
    this.time += dt;
    for (const inst of this.instances.values()) {
      const a = this.reg.archetypes.get(inst.arch);
      if (!a?.systems) continue;
      for (const s of a.systems) {
        const fn = this.reg.systems.get(s);
        if (!fn) throw new Error(`Sistema desconocido: ${s}`);
        fn(this, inst, dt);
      }
    }
  }

  // ───────────────────────── persistencia ─────────────────────────

  snapshot(): WorldSnapshot {
    return structuredClone({
      time: this.time,
      instances: [...this.instances.values()],
      inventory: this.inventory,
      equipped: this.equipped,
      log: this.log,
      logN: this.logN,
    });
  }

  restore(s: WorldSnapshot): void {
    for (const inst of s.instances) {
      // Solo se restauran instancias cuyo arquetipo sigue existiendo y que la escena conoce.
      if (!this.reg.archetypes.has(inst.arch) || !this.instances.has(inst.id)) continue;
      this.instances.set(inst.id, structuredClone(inst));
      this.dirty.add(inst.id);
    }
    this.inventory = s.inventory.filter((id) => this.instances.has(id));
    this.equipped = s.equipped && this.inventory.includes(s.equipped) ? s.equipped : null;
    this.time = s.time;
    this.log = structuredClone(s.log);
    this.logN = s.logN;
  }

  /** Entradas del registro desde un número dado (para la evaluación de una actividad). */
  logSince(n: number): LogEntry[] {
    return this.log.filter((e) => e.n > n);
  }

  get lastLogN(): number {
    return this.logN;
  }
}
