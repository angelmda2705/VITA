import type { ActivityRuntime } from '../activities/ActivityRuntime';
import type { ActivityDef, QuizQ } from '../activities/types';
import { entry, norm, search, tokens } from '../knowledge';
import type { KnowledgeEntry } from '../knowledge/types';
import type { Profile } from '../learning/Profile';
import type { Instance } from '../sim/types';
import type { World } from '../sim/World';
import type { InstructorContext, Verbosity } from './context';

export interface InstructorAnswer {
  text: string;
  source: 'local' | 'ai';
  intent: string;
  /** Hechos del estado o del registro en los que se basa la respuesta. */
  basedOn: string[];
  quiz?: QuizQ;
  knowledge?: string;
  countedHint?: boolean;
}

export interface InstructorInput {
  question: string;
  ctx: InstructorContext;
  world: World;
  runtime: ActivityRuntime | null;
  profile: Profile | null;
  activities: ActivityDef[];
}

const has = (q: string, re: RegExp) => re.test(q);

function explain(e: KnowledgeEntry, level: Verbosity): string {
  const parts = [`**${e.title}** — ${e.short}`];
  if (level === 'básico') parts.push(e.basic);
  else if (level === 'intermedio') parts.push(e.basic, e.detail);
  else parts.push(e.detail, e.technical ?? '');
  if (e.safety?.length) parts.push('Seguridad: ' + e.safety.join(' '));
  if (e.sim) parts.push(`En VITA: ${e.sim}`);
  return parts.filter(Boolean).join('\n\n');
}

function overlap(a: string[], text: string): number {
  const t = norm(text);
  let s = 0;
  for (const tok of a) {
    const stem = tok.length > 5 ? tok.slice(0, -2) : tok;
    if (t.includes(stem)) s += tok.length > 3 ? 2 : 1;
  }
  return s;
}

/**
 * Instructor local basado en reglas. Funciona sin conexión y sin API.
 * Solo afirma lo que aparece en el estado de la simulación o en el registro.
 */
export class RuleInstructor {
  answer(inp: InstructorInput): InstructorAnswer {
    const q = norm(inp.question);
    const toks = tokens(inp.question);

    if (!q) return this.status(inp);
    if (has(q, /^(hola|buenas|buenos dias|buenas tardes|que tal)/)) return this.status(inp, true);
    if (has(q, /(por ?que|porque) no (puedo|se puede|me deja|funciona|sale|deja)|no puedo|no me deja|no se puede|no funciona/)) return this.whyNot(inp, toks);
    if (has(q, /(que hice mal|mis errores|en que me equivoque|que error|por que fallo|errores)/)) return this.mistakes(inp);
    if (has(q, /(preguntame|examiname|evaluame|comprueba|ponme a prueba|quiz|pregunta de repaso|examen)/)) return this.quiz(inp);
    if (has(q, /(que he hecho|que llevo|mi progreso|cuantos pasos|que ya hice|que me falta|que falta)/)) return this.progress(inp);
    if (has(q, /(recomienda|que aprendo|que sigue despues|que mas puedo aprender|siguiente experiencia|que practico)/)) return this.recommend(inp);
    if (has(q, /(diferencia|compara|comparar|versus| vs )/)) return this.compare(inp, toks);
    if (has(q, /(donde (esta|estan|encuentro|hay|queda)|donde se guarda)/)) return this.where(inp, toks);
    if (has(q, /(por ?que (hay que|debo|se debe|se tiene|tengo que|es necesario|primero)|para que (hay que|debo|sirve este paso))/)) return this.whyStep(inp, toks);
    if (has(q, /(que hago|que sigue|que debo hacer|siguiente paso|ayuda|pista|no se que hacer|atorad|atascad|como continuo|como sigo)/)) return this.hint(inp);
    if (has(q, /(que es|que son|para que sirve|para que sirven|como funciona|explica|que significa|que hace)/)) return this.whatIs(inp, toks);
    if (has(q, /(variante|otra version|mas dificil|reto|otro ejercicio)/)) return this.variant(inp);

    // Si menciona un objeto cercano, explica su estado.
    const near = this.matchObject(inp, toks);
    if (near) return this.objectState(inp, near);
    const kb = this.whatIs(inp, toks);
    if (kb.knowledge) return kb;
    return {
      text:
        'No tengo información local suficiente para responder eso con certeza. Puedo explicarte objetos ("¿qué es el gato?"), decirte por qué una acción no funciona ("¿por qué no puedo quitar la rueda?"), darte pistas ("¿qué hago ahora?") o revisar tus errores. Con un modelo de IA configurado en el servidor podré responder preguntas más abiertas.',
      source: 'local',
      intent: 'fallback',
      basedOn: [],
    };
  }

  // ───────────────────────── intenciones ─────────────────────────

  private status(inp: InstructorInput, greet = false): InstructorAnswer {
    const { ctx } = inp;
    const lines: string[] = [];
    if (greet) lines.push('¡Hola! Soy tu instructor de VITA (modo local, basado en reglas).');
    lines.push(`Estás en: ${ctx.sceneName}.`);
    if (ctx.activity) {
      lines.push(`Actividad: ${ctx.activity.title} (${ctx.activity.mode}), progreso ${ctx.activity.progress}.`);
      if (ctx.activity.halted) lines.push(`⚠ Misión detenida: ${ctx.activity.halted}`);
      else if (ctx.activity.current) lines.push(`Paso actual: ${ctx.activity.current.title}.`);
    } else lines.push('No tienes una actividad activa. Habla con un instructor o abre la lista de misiones (J).');
    if (ctx.held) lines.push(`Tienes en la mano: ${ctx.held}.`);
    return { text: lines.join('\n'), source: 'local', intent: 'status', basedOn: ['estado de la actividad', 'ubicación del jugador'] };
  }

  private whyNot(inp: InstructorInput, toks: string[]): InstructorAnswer {
    const { world: w } = inp;
    const ids = [inp.ctx.target?.id, ...inp.ctx.nearby.map((n) => n.id)].filter((x): x is string => !!x);
    type Cand = { inst: Instance; label: string; score: number; reason: string; kind: 'blocked' | 'guard' | 'hidden' };
    const cands: Cand[] = [];
    const scoreTok = toks.filter((t) => !['puedo', 'puede', 'deja', 'funciona'].includes(t));
    for (const id of [...new Set(ids)]) {
      const inst = w.get(id);
      if (!inst) continue;
      const nameScore = overlap(scoreTok, inst.name);
      for (const def of w.archOf(inst).actions) {
        const label = w.label(def.label, inst);
        const s = overlap(scoreTok, label) * 2 + nameScore + (id === inp.ctx.target?.id ? 1 : 0);
        if (s <= 1) continue;
        if (!w.isVisible(inst, def)) {
          cands.push({ inst, label, score: s - 1, reason: `esa acción no aplica en el estado actual de ${inst.name}${this.statusOf(w, inst)}`, kind: 'hidden' });
          continue;
        }
        const g = w.guard?.(w, inst, def);
        if (g?.block) {
          cands.push({ inst, label, score: s + 1, reason: g.message ?? 'una regla de seguridad de la misión lo impide', kind: 'guard' });
          continue;
        }
        const r = w.checkRequires(inst, def);
        if (!r.ok) cands.push({ inst, label, score: s + 1, reason: r.why ?? 'no se cumplen sus requisitos', kind: 'blocked' });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const best = cands[0];
    if (best) {
      const note = best.kind === 'guard' ? '\n\n(Es una regla de seguridad de la misión: corrígelo y podrás continuar.)' : '';
      return {
        text: `No puedes «${best.label}»: ${best.reason}${note}`,
        source: 'local',
        intent: 'why_not',
        basedOn: [`estado de ${best.inst.name}${this.statusOf(w, best.inst)}`, 'reglas del objeto'],
      };
    }
    // Sin coincidencia: usar el último rechazo registrado.
    const last = [...w.log].reverse().find((e) => !e.ok && e.code !== 'needs_choice');
    if (last) {
      const n = w.get(last.obj)?.name ?? last.obj;
      return {
        text: `Tu último intento rechazado fue «${last.action}» en ${n} (registro #${last.n}). Motivo: ${last.msg}`,
        source: 'local',
        intent: 'why_not',
        basedOn: [`registro #${last.n}`],
      };
    }
    return {
      text: 'No encuentro en el registro ningún intento rechazado, y no identifico a qué acción te refieres. Acércate al objeto, intenta la acción y vuelve a preguntarme: te explicaré exactamente qué condición falta.',
      source: 'local',
      intent: 'why_not',
      basedOn: ['registro de acciones (sin rechazos)'],
    };
  }

  private statusOf(w: World, inst: Instance): string {
    const s = w.archOf(inst).status?.(inst.state);
    return s ? ` (${s})` : '';
  }

  private hint(inp: InstructorInput): InstructorAnswer {
    const rt = inp.runtime;
    if (!rt || rt.status === 'complete' || rt.status === 'abandoned') {
      return {
        text: 'No tienes una actividad en curso. Habla con un instructor (Don Beto en el taller, Doña Chela en la cocina) o abre Misiones (J) para empezar una.',
        source: 'local',
        intent: 'hint',
        basedOn: ['sin actividad activa'],
      };
    }
    if (rt.hazard) {
      return { text: `Primero corrige esto: ${rt.hazard.message}`, source: 'local', intent: 'hint', basedOn: ['peligro activo en la simulación'] };
    }
    const h = rt.hint();
    if (!h) return { text: '¡Ya completaste todos los pasos!', source: 'local', intent: 'hint', basedOn: ['pasos de la actividad'] };
    const cost = rt.mode === 'guided' ? '' : rt.mode === 'practice' ? ' (las pistas restan 2 puntos en práctica)' : ' (las pistas restan 5 puntos en desafío)';
    return {
      text: `Pista ${h.level}/${h.step.hints.length} — ${h.text}${cost}`,
      source: 'local',
      intent: 'hint',
      basedOn: [`paso pendiente: ${h.step.title}`],
      countedHint: true,
    };
  }

  private whyStep(inp: InstructorInput, toks: string[]): InstructorAnswer {
    const rt = inp.runtime;
    const defs = rt ? rt.def.steps : inp.activities.flatMap((a) => a.steps);
    let best = defs
      .map((s) => ({ s, score: overlap(toks, `${s.title} ${s.instruction}`) }))
      .sort((a, b) => b.score - a.score)[0];
    if ((!best || best.score < 2) && rt) {
      const cur = rt.current();
      if (cur) best = { s: cur, score: 1 };
    }
    if (best && best.score > 0) {
      return { text: `«${best.s.title}»: ${best.s.why}`, source: 'local', intent: 'why_step', basedOn: ['definición del procedimiento'] };
    }
    return this.whatIs(inp, toks);
  }

  private whatIs(inp: InstructorInput, toks: string[]): InstructorAnswer {
    const { world: w, ctx } = inp;
    // "¿Qué es esto?" → objeto señalado.
    const refersThis = toks.length === 0 || toks.every((t) => ['esto', 'eso', 'este', 'esta', 'aquello'].includes(t));
    let e: KnowledgeEntry | undefined;
    const obj = refersThis && ctx.target ? w.get(ctx.target.id) : this.matchObject(inp, toks);
    if (obj) {
      const k = w.archOf(obj).knowledge;
      e = k ? entry(k) : undefined;
    }
    if (!e) {
      const hit = search(toks.join(' '), 3).find((h) => h.kind === 'entry');
      if (hit?.kind === 'entry') e = hit.item;
    }
    if (e) {
      const extra = obj ? `\n\nEstado actual de ${obj.name}${this.statusOf(w, obj) || ': sin cambios relevantes'}.` : '';
      return { text: explain(e, ctx.level) + extra, source: 'local', intent: 'what_is', basedOn: [`Atlas del Saber: ${e.title}`], knowledge: e.id };
    }
    const anyHit = search(toks.join(' '), 3)[0];
    if (anyHit) {
      const title = anyHit.kind === 'trade' ? anyHit.item.name : anyHit.item.title;
      return {
        text: `Encontré información relacionada en el Atlas: «${title}». Ábrelo desde el Atlas del Saber (tecla K).`,
        source: 'local',
        intent: 'what_is',
        basedOn: ['búsqueda en el Atlas'],
      };
    }
    return { text: 'No encontré ese tema en el Atlas local.', source: 'local', intent: 'what_is', basedOn: [] };
  }

  private matchObject(inp: InstructorInput, toks: string[]): Instance | undefined {
    const { world: w, ctx } = inp;
    const ids = [ctx.target?.id, ...ctx.nearby.map((n) => n.id)].filter((x): x is string => !!x);
    let best: { inst: Instance; s: number } | null = null;
    for (const id of ids) {
      const inst = w.get(id);
      if (!inst) continue;
      const s = overlap(toks, inst.name) + overlap(toks, w.archOf(inst).name);
      if (s > 0 && (!best || s > best.s)) best = { inst, s };
    }
    return best?.inst;
  }

  private objectState(inp: InstructorInput, inst: Instance): InstructorAnswer {
    const w = inp.world;
    const acts = w.actionsFor(inst.id);
    const lines = [`${inst.name}${this.statusOf(w, inst)}.`];
    if (acts.length) lines.push('Acciones posibles ahora: ' + acts.map((a) => `${a.def.label}${a.enabled ? '' : ' (bloqueada: ' + a.why + ')'}`).join('; ') + '.');
    else lines.push('No hay acciones disponibles con él en este momento.');
    return { text: lines.join('\n'), source: 'local', intent: 'object_state', basedOn: [`estado de ${inst.name}`] };
  }

  private progress(inp: InstructorInput): InstructorAnswer {
    const a = inp.ctx.activity;
    if (!a) {
      const ok = inp.world.log.filter((e) => e.ok && !e.info).slice(-5);
      return {
        text: ok.length
          ? 'No hay actividad activa. Tus últimas acciones registradas: ' + ok.map((e) => `${e.action} en ${inp.world.get(e.obj)?.name ?? e.obj}`).join(', ') + '.'
          : 'No hay actividad activa ni acciones registradas todavía.',
        source: 'local',
        intent: 'progress',
        basedOn: ['registro de acciones'],
      };
    }
    const lines = [`${a.title} — ${a.progress} pasos obligatorios.`];
    lines.push(a.done.length ? 'Completado (según el registro): ' + a.done.join(', ') + '.' : 'Aún no se registra ningún paso completado.');
    if (a.pending.length) lines.push('Pendiente: ' + (a.mode === 'Desafío' ? `${a.pending.length} paso(s) (en desafío no se revelan).` : a.pending.join(', ') + '.'));
    return { text: lines.join('\n'), source: 'local', intent: 'progress', basedOn: ['estado de la actividad', 'registro de acciones'] };
  }

  private mistakes(inp: InstructorInput): InstructorAnswer {
    const m = inp.ctx.recentMistakes;
    if (!m.length) return { text: 'No hay errores registrados en esta actividad. ¡Vas bien!', source: 'local', intent: 'mistakes', basedOn: ['registro de acciones'] };
    const TYPE: Record<string, string> = {
      safety: 'seguridad',
      hygiene: 'higiene',
      order: 'orden',
      tool: 'herramienta',
      identification: 'identificación',
      procedure: 'procedimiento',
      physics: 'límite físico',
      concept: 'concepto',
    };
    return {
      text: 'Errores recientes registrados:\n' + m.map((x) => `• [${TYPE[x.type] ?? x.type}] ${x.obj}: ${x.msg}`).join('\n'),
      source: 'local',
      intent: 'mistakes',
      basedOn: ['registro de errores'],
    };
  }

  private quiz(inp: InstructorInput): InstructorAnswer {
    const pool = inp.runtime ? inp.runtime.def.quiz : inp.activities.flatMap((a) => a.quiz);
    if (!pool.length) return { text: 'No tengo preguntas para este tema todavía.', source: 'local', intent: 'quiz', basedOn: [] };
    const q = pool[Math.floor((inp.world.log.length * 7 + pool.length) % pool.length)];
    return { text: `Pregunta de comprobación: ${q.q}`, source: 'local', intent: 'quiz', basedOn: ['banco de preguntas de la actividad'], quiz: q };
  }

  private recommend(inp: InstructorInput): InstructorAnswer {
    const recs = inp.profile?.recommendations(inp.activities) ?? [];
    if (!recs.length) return { text: 'Empieza por "Cambiar una llanta" en el taller o "Huevos a la mexicana" en la cocina.', source: 'local', intent: 'recommend', basedOn: [] };
    return {
      text: 'Según tu desempeño registrado:\n' + recs.map((r) => `• ${r.text} — ${r.reason}`).join('\n'),
      source: 'local',
      intent: 'recommend',
      basedOn: ['perfil de aprendizaje'],
    };
  }

  private compare(inp: InstructorInput, toks: string[]): InstructorAnswer {
    const hits = search(toks.join(' '), 6).filter((h) => h.kind === 'entry');
    if (hits.length >= 2 && hits[0].kind === 'entry' && hits[1].kind === 'entry') {
      const a = hits[0].item;
      const b = hits[1].item;
      return {
        text: `**${a.title}**: ${a.short} ${a.basic}\n\n**${b.title}**: ${b.short} ${b.basic}`,
        source: 'local',
        intent: 'compare',
        basedOn: ['Atlas del Saber'],
      };
    }
    // Comparar procedimientos de aflojar y apretar si se mencionan.
    if (toks.some((t) => t.startsWith('afloj')) && toks.some((t) => t.startsWith('apret'))) {
      return {
        text: 'Aflojar: con la rueda en el piso, ¼ de vuelta en estrella, antes de elevar. Apretar: primero a mano con la rueda en el aire, y el apriete final en estrella con la rueda otra vez en el piso.',
        source: 'local',
        intent: 'compare',
        basedOn: ['procedimiento de cambio de llanta'],
      };
    }
    return this.whatIs(inp, toks);
  }

  private where(inp: InstructorInput, toks: string[]): InstructorAnswer {
    const w = inp.world;
    const scene = inp.ctx.scene;
    let best: { inst: Instance; s: number } | null = null;
    for (const inst of w.instances.values()) {
      if (inst.id === 'player') continue;
      if (w.sceneOf(inst) !== scene) continue;
      const s = overlap(toks, inst.name) * 2 + overlap(toks, w.archOf(inst).name);
      if (s > 1 && (!best || s > best.s)) best = { inst, s };
    }
    if (!best) return { text: 'No encuentro ese objeto en este lugar.', source: 'local', intent: 'where', basedOn: [] };
    const i = best.inst;
    let where = 'en esta sala';
    if (i.loc.t === 'inv') where = 'lo llevas tú (inventario)';
    else if (i.loc.t === 'in') {
      const box = w.get(i.loc.box)!;
      where = `dentro de ${box.name}${box.state.open === false ? ' (está cerrado: ábrelo primero)' : ''}`;
    } else if (i.loc.t === 'slot') where = `colocado en ${w.get(i.loc.slot)?.name ?? 'su lugar'}`;
    return { text: `${i.name}: ${where}.`, source: 'local', intent: 'where', basedOn: [`ubicación registrada de ${i.name}`] };
  }

  private variant(inp: InstructorInput): InstructorAnswer {
    const rt = inp.runtime;
    const txt = rt
      ? `Variantes con los objetos disponibles: repite "${rt.def.title}" en modo ${rt.mode === 'challenge' ? 'desafío con menos tiempo' : 'desafío'}, o pide una misión nueva en el Generador de misiones (tecla N) indicando qué quieres practicar.`
      : 'Abre el Generador de misiones (tecla N) y escribe qué quieres practicar: solo se crearán misiones compatibles con los objetos que existen en VITA.';
    return { text: txt, source: 'local', intent: 'variant', basedOn: ['catálogo de actividades'] };
  }
}
