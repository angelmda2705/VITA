import type { ActionDef, GameEvent, GuardDef, GuardVerdict, Instance, LogEntry, MistakeType } from '../sim/types';
import type { World } from '../sim/World';
import type { ActivityDef, CriterionScore, Evaluation, HazardDef, Mode, StepDef, StepDone } from './types';

export interface StepStatus {
  done: boolean;
  order?: number;
  at?: number;
  outOfOrder?: boolean;
  hints: number;
}

export interface RuntimeSnapshot {
  activity: string;
  mode: Mode;
  status: ActivityRuntime['status'];
  steps: Record<string, StepStatus>;
  startLog: number;
  startTime: number;
  order: number;
  events: { type: string; obj?: string }[];
  hazardHits: Record<string, number>;
  hints: number;
  quiz?: number[];
  autoHints: number;
}

function matchesGuard(g: GuardDef, inst: Instance, action: ActionDef): boolean {
  const acts = Array.isArray(g.on.action) ? g.on.action : [g.on.action];
  if (!acts.includes(action.id)) return false;
  if (g.on.id && g.on.id !== inst.id) return false;
  if (g.on.arch && g.on.arch !== inst.arch) return false;
  if (g.on.tag && !inst.tags.includes(g.on.tag)) return false;
  return true;
}

/**
 * Ejecuta una actividad sobre el mundo: vigila pasos, guardias y peligros, y produce
 * una evaluación basada exclusivamente en acciones registradas.
 */
export class ActivityRuntime {
  status: 'active' | 'halted' | 'complete' | 'abandoned' = 'active';
  steps: Record<string, StepStatus> = {};
  startLog = 0;
  startTime = 0;
  private order = 0;
  private events: { type: string; obj?: string }[] = [];
  hazard: HazardDef | null = null;
  hazardHits: Record<string, number> = {};
  hints = 0;
  autoHints = 0;
  quizAnswers?: number[];
  private off: (() => void) | null = null;
  private lastProgressAt = 0;
  private consecutiveErrors = 0;
  /** Registro de cambios para la interfaz. */
  onChange: (() => void) | null = null;

  constructor(
    readonly def: ActivityDef,
    readonly world: World,
    readonly mode: Mode,
  ) {
    for (const s of def.steps) this.steps[s.id] = { done: false, hints: 0 };
  }

  /** Reinicia los objetos de la escena y comienza la actividad. */
  start(): void {
    const w = this.world;
    // Lo que el jugador trae de otras actividades regresa a su lugar: así siempre hay manos libres.
    const stray = w.inventory.filter((id) => !this.def.resetIds.includes(id));
    if (stray.length) w.reset(stray);
    w.reset(this.def.resetIds, this.def.setup ?? {});
    const p = w.get('player');
    if (p && this.def.playerSetup) for (const [k, v] of Object.entries(this.def.playerSetup)) w.setState(p, k, v);
    this.startLog = w.lastLogN;
    this.startTime = w.time;
    this.lastProgressAt = w.time;
    this.attach();
    this.update();
  }

  /** Conecta guardias y eventos (también al restaurar una partida). */
  attach(): void {
    const w = this.world;
    w.guard = (ww, inst, action) => this.guardHook(inst, action);
    this.off?.();
    this.off = w.on((e) => this.onEvent(e));
  }

  dispose(): void {
    this.off?.();
    this.off = null;
    if (this.world.guard) this.world.guard = null;
  }

  private guardHook(inst: Instance, action: ActionDef): GuardVerdict {
    if (this.status === 'complete' || this.status === 'abandoned') return { block: false };
    for (const g of this.def.guards) {
      if (!matchesGuard(g, inst, action)) continue;
      const r = this.world.check(g.require, inst);
      if (!r.ok) return { block: true, guard: g, message: g.message };
    }
    return { block: false };
  }

  private onEvent(e: GameEvent): void {
    if (this.status === 'complete' || this.status === 'abandoned') return;
    if (e.type === 'action' || e.type === 'blocked' || e.type === 'guard' || e.type === 'wrong_choice') {
      if (e.type === 'action') this.consecutiveErrors = 0;
      else this.consecutiveErrors++;
    } else {
      this.events.push({ type: e.type, obj: e.obj });
    }
    this.update();
  }

  // ───────────────────────── progreso ─────────────────────────

  private entries(): LogEntry[] {
    return this.world.logSince(this.startLog);
  }

  isDone(d: StepDone): boolean {
    const w = this.world;
    if ('cond' in d) {
      const self = w.get('player');
      return !!self && w.check(d.cond, self).ok;
    }
    if ('did' in d) {
      const acts = Array.isArray(d.did.action) ? d.did.action : [d.did.action];
      const need = d.did.count ?? d.did.times ?? 1;
      const seen = new Set<string>();
      let n = 0;
      for (const e of this.entries()) {
        if (!e.ok || !acts.includes(e.action)) continue;
        if (d.did.obj && e.obj !== d.did.obj) continue;
        if (d.did.arch && e.arch !== d.did.arch) continue;
        if (d.did.tag) {
          const inst = w.get(e.obj);
          if (!inst || !inst.tags.includes(d.did.tag)) continue;
        }
        // Para contar "N objetos distintos" (p. ej. 5 birlos) se cuentan ids únicos.
        if (d.did.count) {
          if (seen.has(e.obj)) continue;
          seen.add(e.obj);
        }
        n++;
      }
      return n >= need;
    }
    return this.events.some((e) => e.type === d.event && (!d.obj || e.obj === d.obj));
  }

  update(): void {
    if (this.status === 'complete' || this.status === 'abandoned') return;
    const w = this.world;
    let changed = false;

    // Peligros activos: la misión se detiene mientras persistan.
    let active: HazardDef | null = null;
    for (const h of this.def.hazards ?? []) {
      const self = w.get('player')!;
      if (w.check(h.when, self).ok) {
        active = h;
        break;
      }
    }
    if (active?.id !== this.hazard?.id) {
      if (active) this.hazardHits[active.id] = (this.hazardHits[active.id] ?? 0) + 1;
      this.hazard = active;
      this.status = active ? 'halted' : 'active';
      changed = true;
    }

    if (!this.hazard) {
      for (const s of this.def.steps) {
        const st = this.steps[s.id];
        if (st.done) continue;
        if (!this.isDone(s.done)) continue;
        st.done = true;
        st.order = ++this.order;
        st.at = w.time;
        st.outOfOrder = (s.after ?? []).some((a) => !this.steps[a]?.done);
        this.lastProgressAt = w.time;
        changed = true;
      }
      const required = this.def.steps.filter((s) => !s.optional);
      if (required.every((s) => this.steps[s.id].done)) {
        this.status = 'complete';
        this.world.guard = null;
        changed = true;
      }
    }
    if (changed) this.onChange?.();
  }

  /** Paso que el usuario debería atender ahora. */
  current(): StepDef | null {
    const pending = this.def.steps.filter((s) => !this.steps[s.id].done);
    const ready = pending.find((s) => !s.optional && (s.after ?? []).every((a) => this.steps[a]?.done));
    return ready ?? pending.find((s) => !s.optional) ?? null;
  }

  progress(): { done: number; total: number } {
    const req = this.def.steps.filter((s) => !s.optional);
    return { done: req.filter((s) => this.steps[s.id].done).length, total: req.length };
  }

  /** Pista progresiva del paso actual. */
  hint(auto = false): { step: StepDef; text: string; level: number } | null {
    const s = this.current();
    if (!s) return null;
    const st = this.steps[s.id];
    const level = Math.min(st.hints, s.hints.length - 1);
    st.hints++;
    if (auto) this.autoHints++;
    else this.hints++;
    this.lastProgressAt = this.world.time;
    this.consecutiveErrors = 0;
    this.onChange?.();
    return { step: s, text: s.hints[Math.max(0, level)] ?? s.instruction, level: level + 1 };
  }

  /** En modo práctica la IA/instructor interviene si detecta dificultades. */
  needsHelp(): string | null {
    if (this.mode !== 'practice' || this.status !== 'active') return null;
    if (this.consecutiveErrors >= 2) return 'errors';
    if (this.world.time - this.lastProgressAt > 75) return 'stuck';
    return null;
  }

  recentMistakes(n = 5): LogEntry[] {
    return this.entries()
      .filter((e) => e.mistake)
      .slice(-n);
  }

  // ───────────────────────── evaluación ─────────────────────────

  answerQuiz(answers: number[]): void {
    this.quizAnswers = answers;
  }

  evaluate(): Evaluation {
    const def = this.def;
    const log = this.entries();
    const mistakes = log.filter((e) => e.mistake);
    const count = (t: MistakeType | MistakeType[]) => {
      const ts = Array.isArray(t) ? t : [t];
      return mistakes.filter((m) => ts.includes(m.mistake!.type)).length;
    };
    const outOfOrder = Object.values(this.steps).filter((s) => s.outOfOrder).length;
    const hazardCount = Object.values(this.hazardHits).reduce((a, b) => a + b, 0);
    const orderErrors = count('order') + outOfOrder;
    const toolErrors = count('tool');
    const safety = count(['safety', 'hygiene']) + hazardCount;
    const identifyEntries = log.filter((e) => e.code === 'ok' || e.code === 'wrong_choice').filter((e) => e.choice);
    const wrongChoices = log.filter((e) => e.code === 'wrong_choice').length;
    const identWrong = count('identification');
    const required = def.steps.filter((s) => !s.optional);
    const doneReq = required.filter((s) => this.steps[s.id].done).length;
    const completed = this.status === 'complete';

    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const criteria: CriterionScore[] = [];
    const add = (id: string, label: string, weight: number, score: number, detail: string) =>
      criteria.push({ id, label, weight, score: clamp(score), detail });

    add('completion', 'Capacidad de completar el procedimiento', 25, doneReq / Math.max(1, required.length), `${doneReq} de ${required.length} pasos obligatorios.`);
    add('safety', 'Cumplimiento de medidas de seguridad e higiene', 20, 1 - safety * 0.34, safety === 0 ? 'Sin infracciones de seguridad.' : `${safety} infracción(es) de seguridad o higiene detectadas.`);
    add('order', 'Orden de las operaciones', 15, 1 - orderErrors * 0.2, orderErrors === 0 ? 'Secuencia correcta.' : `${orderErrors} acción(es) fuera de orden.`);
    add('tools', 'Uso correcto de las herramientas', 10, 1 - toolErrors * 0.25, toolErrors === 0 ? 'Herramientas correctas en cada paso.' : `${toolErrors} intento(s) sin la herramienta adecuada.`);
    const identTotal = identifyEntries.length;
    add(
      'identification',
      'Identificación de componentes',
      10,
      identTotal === 0 ? (completed ? 1 : 0) : 1 - identWrong / Math.max(identTotal, 1),
      identWrong === 0 ? 'Identificaste correctamente los componentes.' : `${identWrong} identificación(es) incorrecta(s).`,
    );
    const quizTotal = def.quiz.length;
    let quizCorrect = 0;
    if (this.quizAnswers) def.quiz.forEach((q, i) => (quizCorrect += this.quizAnswers![i] === q.answer ? 1 : 0));
    const conceptWrong = count('concept');
    add(
      'comprehension',
      'Comprensión de las razones de cada paso',
      15,
      quizTotal ? quizCorrect / quizTotal - conceptWrong * 0.1 : 1 - conceptWrong * 0.2,
      this.quizAnswers ? `${quizCorrect} de ${quizTotal} preguntas de comprobación.` : 'Preguntas de comprobación pendientes.',
    );
    add('errors', 'Número de errores', 5, 1 - mistakes.length / 12, `${mistakes.length} error(es) registrados.`);

    const outcome = def.outcome?.(this.world) ?? undefined;
    if (outcome) add('outcome', 'Resultado obtenido', 20, outcome.quality / 100, outcome.label);

    const totalW = criteria.reduce((a, c) => a + c.weight, 0);
    let score = (criteria.reduce((a, c) => a + c.weight * c.score, 0) / totalW) * 100;
    const hintCost = this.mode === 'guided' ? 0 : this.mode === 'practice' ? 2 : 5;
    score -= this.hints * hintCost;
    score = Math.max(0, Math.min(100, Math.round(score)));

    const safetyScore = criteria.find((c) => c.id === 'safety')!.score;
    const passed = completed && score >= 70 && safetyScore >= 0.6 && (!outcome || outcome.quality >= 50);

    // Evidencia por habilidad (solo acciones registradas).
    const skillEvidence: Evaluation['skillEvidence'] = {};
    const bump = (skill: string | undefined, ok: boolean) => {
      if (!skill) return;
      skillEvidence[skill] ??= { ok: 0, err: 0 };
      if (ok) skillEvidence[skill].ok++;
      else skillEvidence[skill].err++;
    };
    for (const e of log) {
      if (e.info && !e.choice) continue;
      if (e.ok) bump(e.skill, true);
      else if (e.mistake) bump(e.skill, false);
    }
    for (const s of def.steps) if (this.steps[s.id].done) bump(s.skill, true);
    if (this.quizAnswers) def.quiz.forEach((q, i) => bump(q.skill, this.quizAnswers![i] === q.answer));

    // Agrupar errores para la retroalimentación.
    const grouped = new Map<string, { type: MistakeType; message: string; count: number }>();
    for (const m of mistakes) {
      const k = m.mistake!.type + '|' + m.mistake!.message;
      const g = grouped.get(k);
      if (g) g.count++;
      else grouped.set(k, { type: m.mistake!.type, message: m.mistake!.message, count: 1 });
    }
    for (const [id, n] of Object.entries(this.hazardHits)) {
      const h = def.hazards?.find((x) => x.id === id);
      if (h) grouped.set('hazard|' + id, { type: h.type, message: h.message, count: n });
    }

    const feedback: string[] = [];
    if (!completed) feedback.push('La actividad no se completó: termina todos los pasos obligatorios para obtener una evaluación completa.');
    for (const s of def.steps) {
      if (this.steps[s.id].outOfOrder) feedback.push(`"${s.title}" se realizó antes de un paso previo necesario. ${s.why}`);
    }
    if (safety > 0) feedback.push('Repasa las medidas de seguridad: en la vida real esos errores pueden causar lesiones.');
    if (this.hints > 0 && this.mode !== 'guided') feedback.push(`Usaste ${this.hints} pista(s). Intenta el modo desafío sin pistas para demostrar dominio.`);
    if (outcome) feedback.push(...outcome.details);
    if (passed && this.mode !== 'challenge') feedback.push('¡Bien hecho! Cuando te sientas listo, prueba el modo desafío para demostrar dominio.');

    return {
      activity: def.id,
      title: def.title,
      mode: this.mode,
      completed,
      passed,
      score,
      criteria,
      mistakes: [...grouped.values()],
      stats: {
        seconds: Math.round(this.world.time - this.startTime),
        actions: log.filter((e) => !e.info).length,
        mistakes: mistakes.length,
        safety,
        hints: this.hints,
        orderErrors,
        wrongChoices,
      },
      skillEvidence,
      outcome,
      quiz: this.quizAnswers ? { correct: quizCorrect, total: quizTotal } : undefined,
      feedback,
      badge: passed ? `${def.title} — ${this.mode === 'challenge' ? 'Desafío superado' : 'Completado'}` : undefined,
      at: Date.now(),
    };
  }

  // ───────────────────────── persistencia ─────────────────────────

  snapshot(): RuntimeSnapshot {
    return structuredClone({
      activity: this.def.id,
      mode: this.mode,
      status: this.status,
      steps: this.steps,
      startLog: this.startLog,
      startTime: this.startTime,
      order: this.order,
      events: this.events,
      hazardHits: this.hazardHits,
      hints: this.hints,
      quiz: this.quizAnswers,
      autoHints: this.autoHints,
    });
  }

  static restore(def: ActivityDef, world: World, s: RuntimeSnapshot): ActivityRuntime {
    const r = new ActivityRuntime(def, world, s.mode);
    r.status = s.status;
    for (const [k, v] of Object.entries(s.steps)) if (r.steps[k]) r.steps[k] = v;
    r.startLog = s.startLog;
    r.startTime = s.startTime;
    r.order = s.order;
    r.events = s.events;
    r.hazardHits = s.hazardHits;
    r.hints = s.hints;
    r.autoHints = s.autoHints ?? 0;
    r.quizAnswers = s.quiz;
    r.lastProgressAt = world.time;
    if (r.status === 'active' || r.status === 'halted') r.attach();
    return r;
  }
}
