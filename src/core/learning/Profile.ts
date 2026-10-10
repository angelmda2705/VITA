import type { ActivityDef, Evaluation, Mode } from '../activities/types';
import type { MistakeType } from '../sim/types';
import { SKILLS, SKILL_BY_ID } from './skills';

export type SkillLevel = 'nuevo' | 'practicando' | 'competente' | 'dominado';
export type ActivityState = 'sin intentar' | 'en progreso' | 'completada' | 'dominada';

export const LEVEL_ORDER: SkillLevel[] = ['nuevo', 'practicando', 'competente', 'dominado'];

export interface SkillRecord {
  ok: number;
  err: number;
  /** Veces que se demostró en una actividad aprobada (práctica o desafío). */
  demonstrated: number;
  /** Aprobada en modo desafío con desempeño limpio. */
  mastered: boolean;
  lastAt: number;
}

export interface Attempt {
  activity: string;
  title: string;
  mode: Mode;
  score: number;
  passed: boolean;
  completed: boolean;
  seconds: number;
  hints: number;
  mistakes: number;
  safety: number;
  comprehension: number | null;
  at: number;
}

export interface ProfileData {
  version: 1;
  name: string;
  createdAt: number;
  attempts: Attempt[];
  skills: Record<string, SkillRecord>;
  errors: Record<string, { type: MistakeType; count: number; lastAt: number }>;
  practiceSeconds: number;
  hintsUsed: number;
  badges: { id: string; title: string; at: number }[];
  started: string[];
  /** Misiones creadas por el generador y validadas. */
  generated: unknown[];
}

export interface Recommendation {
  activity?: string;
  mode?: Mode;
  text: string;
  reason: string;
}

export function emptyProfile(name = 'Aprendiz'): ProfileData {
  return {
    version: 1,
    name,
    createdAt: Date.now(),
    attempts: [],
    skills: {},
    errors: {},
    practiceSeconds: 0,
    hintsUsed: 0,
    badges: [],
    started: [],
    generated: [],
  };
}

/** Perfil de aprendizaje: la evidencia proviene solo de evaluaciones basadas en acciones registradas. */
export class Profile {
  constructor(public data: ProfileData = emptyProfile()) {}

  markStarted(activity: string): void {
    if (!this.data.started.includes(activity)) this.data.started.push(activity);
  }

  record(ev: Evaluation): { newBadges: string[]; mastered: string[] } {
    const d = this.data;
    const comp = ev.criteria.find((c) => c.id === 'comprehension');
    d.attempts.push({
      activity: ev.activity,
      title: ev.title,
      mode: ev.mode,
      score: ev.score,
      passed: ev.passed,
      completed: ev.completed,
      seconds: ev.stats.seconds,
      hints: ev.stats.hints,
      mistakes: ev.stats.mistakes,
      safety: ev.stats.safety,
      comprehension: ev.quiz ? comp?.score ?? null : null,
      at: ev.at,
    });
    d.practiceSeconds += ev.stats.seconds;
    d.hintsUsed += ev.stats.hints;
    for (const m of ev.mistakes) {
      const k = m.message.slice(0, 140);
      const e = (d.errors[k] ??= { type: m.type, count: 0, lastAt: 0 });
      e.count += m.count;
      e.lastAt = ev.at;
    }
    const mastered: string[] = [];
    const cleanChallenge = ev.mode === 'challenge' && ev.passed && ev.score >= 85 && ev.stats.safety === 0 && (comp?.score ?? 0) >= 0.75;
    for (const [skill, evd] of Object.entries(ev.skillEvidence)) {
      const r = (d.skills[skill] ??= { ok: 0, err: 0, demonstrated: 0, mastered: false, lastAt: 0 });
      r.ok += evd.ok;
      r.err += evd.err;
      r.lastAt = ev.at;
      if (ev.passed && ev.mode !== 'guided') r.demonstrated++;
      const cleanSkill = evd.err === 0 || evd.ok / (evd.ok + evd.err) >= 0.85;
      // Dominio: desafío limpio + al menos una aprobación previa (la repetición demuestra consistencia).
      if (cleanChallenge && cleanSkill && this.passedCount(ev.activity) >= 2 && !r.mastered) {
        r.mastered = true;
        mastered.push(skill);
      }
    }
    const newBadges: string[] = [];
    const award = (id: string, title: string) => {
      if (d.badges.some((b) => b.id === id)) return;
      d.badges.push({ id, title, at: ev.at });
      newBadges.push(title);
    };
    if (ev.completed) award(`${ev.activity}:completed`, `Completaste: ${ev.title}`);
    if (ev.passed && ev.mode === 'practice') award(`${ev.activity}:practice`, `Práctica aprobada: ${ev.title}`);
    if (cleanChallenge) award(`${ev.activity}:challenge`, `Desafío superado: ${ev.title}`);
    if (this.activityState(ev.activity) === 'dominada') award(`${ev.activity}:mastery`, `Dominio demostrado: ${ev.title}`);
    return { newBadges, mastered };
  }

  passedCount(activity: string): number {
    return this.data.attempts.filter((a) => a.activity === activity && a.passed).length;
  }

  activityState(activity: string): ActivityState {
    const at = this.data.attempts.filter((a) => a.activity === activity);
    const challengeClean = at.some((a) => a.mode === 'challenge' && a.passed && a.score >= 85 && a.safety === 0 && (a.comprehension ?? 0) >= 0.75);
    if (challengeClean && at.filter((a) => a.passed).length >= 2) return 'dominada';
    if (at.some((a) => a.completed)) return 'completada';
    if (at.length > 0 || this.data.started.includes(activity)) return 'en progreso';
    return 'sin intentar';
  }

  bestScore(activity: string): number | null {
    const s = this.data.attempts.filter((a) => a.activity === activity).map((a) => a.score);
    return s.length ? Math.max(...s) : null;
  }

  level(skill: string): SkillLevel {
    const r = this.data.skills[skill];
    if (!r || r.ok + r.err === 0) return 'nuevo';
    if (r.mastered) return 'dominado';
    const ratio = r.ok / (r.ok + r.err);
    if (r.demonstrated >= 1 && ratio >= 0.7) return 'competente';
    return 'practicando';
  }

  /** Errores más frecuentes del usuario. */
  frequentErrors(n = 5) {
    return Object.entries(this.data.errors)
      .map(([message, e]) => ({ message, ...e }))
      .sort((a, b) => b.count - a.count)
      .slice(0, n);
  }

  /** Recomendaciones basadas en el desempeño observado. */
  recommendations(activities: ActivityDef[]): Recommendation[] {
    const out: Recommendation[] = [];
    const seen = new Set<string>();
    const push = (r: Recommendation) => {
      const k = `${r.activity}|${r.mode}`;
      if (seen.has(k)) return;
      seen.add(k);
      out.push(r);
    };

    // 1) Seguridad primero.
    const safetyErr = Object.values(this.data.errors).filter((e) => e.type === 'safety' || e.type === 'hygiene').reduce((a, e) => a + e.count, 0);
    const lastAttempts = [...this.data.attempts].reverse();
    if (safetyErr > 0) {
      const lastUnsafe = lastAttempts.find((a) => a.safety > 0);
      if (lastUnsafe)
        push({
          activity: lastUnsafe.activity,
          mode: 'guided',
          text: `Repite "${lastUnsafe.title}" en modo guiado poniendo atención a la seguridad.`,
          reason: `Se registraron ${safetyErr} infracción(es) de seguridad o higiene.`,
        });
    }

    // 2) Progresión de modos por actividad.
    for (const a of activities) {
      const at = this.data.attempts.filter((x) => x.activity === a.id);
      if (at.length === 0) continue;
      const st = this.activityState(a.id);
      if (st === 'dominada') continue;
      const passedModes = new Set(at.filter((x) => x.passed).map((x) => x.mode));
      if (passedModes.has('practice') || passedModes.has('challenge')) {
        push({ activity: a.id, mode: 'challenge', text: `Demuestra dominio de "${a.title}" en modo desafío, sin pistas.`, reason: 'Ya aprobaste la práctica; el dominio exige un desafío limpio.' });
      } else if (passedModes.has('guided')) {
        push({ activity: a.id, mode: 'practice', text: `Pasa a modo práctica en "${a.title}".`, reason: 'Completaste el modo guiado: ahora con menos indicaciones.' });
      } else {
        push({ activity: a.id, mode: 'guided', text: `Termina "${a.title}" en modo guiado.`, reason: 'Aún no hay un intento aprobado.' });
      }
    }

    // 3) Habilidad más débil.
    const weak = Object.entries(this.data.skills)
      .filter(([, r]) => r.ok + r.err >= 3)
      .map(([id, r]) => ({ id, ratio: r.ok / (r.ok + r.err) }))
      .sort((a, b) => a.ratio - b.ratio)[0];
    if (weak && weak.ratio < 0.75) {
      const act = activities.find((a) => a.skills.includes(weak.id));
      const name = SKILL_BY_ID.get(weak.id)?.name ?? weak.id;
      if (act) push({ activity: act.id, mode: 'practice', text: `Refuerza "${name}" con "${act.title}".`, reason: `Tu tasa de acierto en ${name} es ${Math.round(weak.ratio * 100)} %.` });
    }

    // 4) Nuevas experiencias cuyos prerrequisitos se cumplen.
    for (const a of activities) {
      if (this.data.attempts.some((x) => x.activity === a.id)) continue;
      const pre = a.prerequisites ?? [];
      if (pre.every((p) => this.activityState(p) === 'completada' || this.activityState(p) === 'dominada')) {
        push({ activity: a.id, mode: 'guided', text: `Explora "${a.title}".`, reason: pre.length ? 'Cumples los prerrequisitos.' : 'Experiencia disponible sin requisitos.' });
      }
    }
    return out.slice(0, 6);
  }

  /** Resumen por dominio para el mapa de habilidades. */
  domainSummary(domain: string) {
    const nodes = SKILLS.filter((s) => s.domain === domain);
    const levels = nodes.map((n) => this.level(n.id));
    return {
      total: nodes.length,
      mastered: levels.filter((l) => l === 'dominado').length,
      competent: levels.filter((l) => l === 'competente').length,
      practicing: levels.filter((l) => l === 'practicando').length,
    };
  }
}
