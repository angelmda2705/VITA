export type KnowledgeCategory =
  | 'herramienta'
  | 'componente'
  | 'concepto'
  | 'seguridad'
  | 'ingrediente'
  | 'utensilio'
  | 'tecnica'
  | 'lugar'
  | 'equipo';

/** Entrada del Atlas del Saber: explica qué es algo en tres niveles de profundidad. */
export interface KnowledgeEntry {
  id: string;
  title: string;
  category: KnowledgeCategory;
  /** "¿Qué es?" en una línea. */
  short: string;
  /** Explicación sencilla (nivel básico). */
  basic: string;
  /** Cómo funciona (nivel intermedio). */
  detail: string;
  /** Detalle técnico (nivel avanzado). */
  technical?: string;
  uses?: string[];
  safety?: string[];
  steps?: string[];
  facts?: string[];
  related?: string[];
  /** Cómo lo representa VITA y qué simplifica. */
  sim?: string;
  keywords?: string[];
}

export interface CourseChapter {
  title: string;
  body: string;
  keyPoints: string[];
  check?: { q: string; options: string[]; answer: number; explain: string };
}

export interface Course {
  id: string;
  title: string;
  level: 'básico' | 'intermedio' | 'avanzado';
  summary: string;
  chapters: CourseChapter[];
  related?: string[];
  keywords?: string[];
}

export interface TradeGuide {
  id: string;
  name: string;
  aliases: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  summary: string;
  whatTheyDo: string[];
  tools: { name: string; what: string }[];
  concepts: { name: string; what: string }[];
  roadmap: { stage: string; goals: string[] }[];
  safety: string[];
  realWorld: string;
  vita?: { activities: string[]; note: string };
  /** true si fue generado por IA (contenido sin revisión humana). */
  generated?: boolean;
}
