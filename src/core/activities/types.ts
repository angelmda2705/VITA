import type { Cond, GuardDef, MistakeType, StateMap } from '../sim/types';
import type { World } from '../sim/World';

export type Mode = 'guided' | 'practice' | 'challenge';

export const MODE_LABEL: Record<Mode, string> = {
  guided: 'Guiado',
  practice: 'Práctica',
  challenge: 'Desafío',
};

/** Criterio de finalización de un paso. Se evalúa contra el estado o el registro, nunca contra la IA. */
export type StepDone =
  | { cond: Cond }
  | { did: { obj?: string; arch?: string; tag?: string; action: string | string[]; count?: number; times?: number } }
  | { event: string; obj?: string };

export interface StepDef {
  id: string;
  title: string;
  /** Indicación completa (modo guiado). */
  instruction: string;
  /** Razón del paso: se usa para explicar y para comprobar comprensión. */
  why: string;
  /** Pistas progresivas: de la más general a la más concreta. */
  hints: string[];
  done: StepDone;
  after?: string[];
  optional?: boolean;
  skill: string;
  /** Instancias a resaltar en modo guiado. */
  focus?: string[];
}

/** Situaciones peligrosas que detienen la misión hasta corregirse. */
export interface HazardDef {
  id: string;
  when: Cond;
  message: string;
  type: MistakeType;
}

export interface QuizQ {
  q: string;
  options: string[];
  answer: number;
  explain: string;
  skill: string;
}

export interface Outcome {
  label: string;
  quality: number;
  details: string[];
}

export interface ActivityDef {
  id: string;
  title: string;
  domain: string;
  scene: string;
  summary: string;
  objective: string;
  disclaimer: string;
  difficulty: 1 | 2 | 3;
  estMinutes: number;
  giver?: string;
  resetIds: string[];
  setup?: Record<string, StateMap>;
  playerSetup?: StateMap;
  steps: StepDef[];
  guards: GuardDef[];
  hazards?: HazardDef[];
  quiz: QuizQ[];
  commonErrors: { title: string; explain: string }[];
  skills: string[];
  outcome?: (w: World) => Outcome | null;
  prerequisites?: string[];
  /** Arquetipos necesarios (para el validador de misiones). */
  uses?: string[];
  /** Misión creada por el generador (datos validados). */
  generated?: boolean;
}

export interface CriterionScore {
  id: string;
  label: string;
  weight: number;
  score: number;
  detail: string;
}

export interface Evaluation {
  activity: string;
  title: string;
  mode: Mode;
  completed: boolean;
  passed: boolean;
  score: number;
  criteria: CriterionScore[];
  mistakes: { type: MistakeType; message: string; count: number }[];
  stats: {
    seconds: number;
    actions: number;
    mistakes: number;
    safety: number;
    hints: number;
    orderErrors: number;
    wrongChoices: number;
  };
  skillEvidence: Record<string, { ok: number; err: number }>;
  outcome?: Outcome;
  quiz?: { correct: number; total: number };
  feedback: string[];
  badge?: string;
  at: number;
}
