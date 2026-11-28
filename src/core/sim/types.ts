/**
 * Tipos del motor de objetos interactivos de VITA.
 *
 * Todo lo que vive aquí es lógica determinista: el render 3D solo lee estos
 * datos y la IA solo puede *proponer* acciones de la lista permitida.
 */

export type V = string | number | boolean | null;
export type StateMap = Record<string, V>;
export type Vec3 = [number, number, number];

/** Dónde se encuentra físicamente una instancia. */
export type Loc =
  | { t: 'world'; scene: string; p: Vec3; r?: number }
  | { t: 'inv' }
  | { t: 'slot'; slot: string }
  | { t: 'in'; box: string }
  | { t: 'gone' };

export type LocKind = Loc['t'];

/** Categorías de error que usa la evaluación. */
export type MistakeType =
  | 'tool'
  | 'order'
  | 'safety'
  | 'hygiene'
  | 'identification'
  | 'procedure'
  | 'physics'
  | 'concept';

/**
 * Referencia a una instancia:
 *  - 'self'    → la instancia que recibe la acción
 *  - 'player'  → el jugador
 *  - 'held'    → el objeto equipado en la mano
 *  - '$param'  → id guardado en params de la instancia
 *  - cualquier otro texto → id literal
 */
export type Ref = string;

/**
 * Valor de una expresión. `{ input: true }` es la medición del gesto con el que el usuario
 * realizó la acción (por ejemplo, el par aplicado con la llave); si no hubo gesto, se usa `fallback`.
 */
export type ValueExpr = V | { param: string } | { stateOf: Ref; key: string } | { input: true; fallback: number };

interface CondMeta {
  /** Explicación para el usuario cuando la condición falla. */
  why?: string;
  /** Tipo de error que se registra si el usuario intenta la acción. */
  err?: MistakeType;
}

export type Cond =
  | (CondMeta & { st: Ref; key: string; eq?: V; ne?: V; gte?: number; lte?: number; gt?: number; lt?: number; in?: V[] })
  | (CondMeta & { equipped: string })
  | (CondMeta & { has: string })
  | (CondMeta & { loc: Ref; t: LocKind | LocKind[] })
  | (CondMeta & { slotted: Ref; tag?: string; empty?: boolean })
  | (CondMeta & { inSlotTagged: Ref; tag: string })
  | (CondMeta & { count: { tag: string; key: string; eq?: V; in?: V[] }; gte?: number; lte?: number; eqN?: number })
  | (CondMeta & { fn: string; args?: Record<string, ValueExpr> })
  | (CondMeta & { all: Cond[] })
  | (CondMeta & { any: Cond[] })
  | (CondMeta & { not: Cond });

export type Effect =
  | { set: Ref; key: string; value: ValueExpr }
  | { inc: Ref; key: string; by: number; min?: number; max?: number }
  | { setTag: string; key: string; value: ValueExpr }
  | { pickup: Ref }
  | { placeEquippedIn: Ref }
  | { storeEquippedIn: Ref }
  | { consumeEquipped: true }
  | { relocate: Ref; loc: Loc }
  | { emit: string; data?: Record<string, V> }
  | { fx: string; args?: Record<string, ValueExpr> };

export interface ChoiceOption {
  id: string;
  label: string;
  correct: boolean;
  feedback: string;
  effects?: Effect[];
}

export interface ChoiceDef {
  kind: 'identify' | 'decision' | 'concept';
  question: string;
  options: ChoiceOption[];
}

export type AnimKind =
  | 'use'
  | 'pickup'
  | 'place'
  | 'push'
  | 'talk'
  | 'inspect'
  | 'cut'
  | 'stir'
  | 'wash'
  | 'crank';

export interface ActionDef {
  id: string;
  label: string;
  /** Si es falsa la acción no aparece en el menú. */
  visible?: Cond;
  /** Requisitos: si fallan, la acción se rechaza y se explica el motivo. */
  requires?: Cond[];
  effects?: Effect[];
  choice?: ChoiceDef;
  anim?: AnimKind;
  duration?: number;
  sfx?: string;
  message?: string;
  /** Nodo del mapa de habilidades que se practica con esta acción. */
  skill?: string;
  /** Acciones informativas: no cuentan como errores ni avances de procedimiento. */
  info?: boolean;
  /** La acción se realiza con un gesto medido (girar, bombear, dar par) en lugar de un clic. */
  gesture?: GestureDef;
}

/**
 * Gesto físico: el usuario arrastra en círculo. La interfaz mide y entrega un número a la
 * simulación (`input`): grados girados o par en N·m. Las reglas siguen siendo deterministas.
 */
export interface GestureDef {
  kind: 'rotate' | 'crank' | 'torque';
  /** Sentido del giro visto de frente: cw = horario (apretar), ccw = antihorario (aflojar). */
  dir: 'cw' | 'ccw';
  /** Vueltas necesarias (rotate/crank). */
  turns?: number;
  /** Para torque: rango correcto y escala del medidor (N·m). */
  target?: [number, number];
  max?: number;
  /** N·m por grado girado después de asentar (torque). */
  rate?: number;
  prompt: string;
}

export interface Archetype {
  id: string;
  name: string;
  description: string;
  tags: string[];
  /** Id del constructor de modelo 3D (estilizado). */
  model: string;
  /** Id de la entrada en el Atlas del Saber. */
  knowledge?: string;
  initial: StateMap;
  actions: ActionDef[];
  /** Sistemas continuos (calor, cocción, temporizador...). */
  systems?: string[];
  /** Para zócalos: etiquetas aceptadas. */
  accepts?: string[];
  /** Objetos voluminosos: solo se puede cargar uno a la vez. */
  bulky?: boolean;
  /** Texto del estado para el HUD. */
  status?: (s: StateMap) => string;
  /** Radio de interacción en metros. */
  reach?: number;
}

export interface InstanceDef {
  id: string;
  arch: string;
  name?: string;
  tags?: string[];
  state?: StateMap;
  loc: Loc;
  params?: Record<string, string>;
}

export interface Instance {
  id: string;
  arch: string;
  name: string;
  tags: string[];
  state: StateMap;
  loc: Loc;
  params: Record<string, string>;
}

export interface CondResult {
  ok: boolean;
  why?: string;
  err?: MistakeType;
}

export interface Mistake {
  type: MistakeType;
  severity: 1 | 2 | 3;
  message: string;
}

export type ResultCode = 'ok' | 'blocked' | 'guard' | 'invalid' | 'wrong_choice' | 'needs_choice';

export interface ActionResult {
  ok: boolean;
  code: ResultCode;
  message: string;
  mistake?: Mistake;
  events: GameEvent[];
  choice?: ChoiceDef;
}

export interface GameEvent {
  type: string;
  obj?: string;
  action?: string;
  data?: Record<string, V>;
}

export interface LogEntry {
  n: number;
  t: number;
  obj: string;
  arch: string;
  action: string;
  ok: boolean;
  code: ResultCode;
  msg: string;
  choice?: string;
  mistake?: Mistake;
  skill?: string;
  info?: boolean;
}

/** Guardia de procedimiento/seguridad que agrega una actividad sobre las reglas físicas. */
export interface GuardDef {
  id: string;
  /** Selector de acción: por arquetipo, etiqueta o id. */
  on: { arch?: string; tag?: string; id?: string; action: string | string[] };
  require: Cond;
  message: string;
  type: MistakeType;
}

export interface GuardVerdict {
  block: boolean;
  guard?: GuardDef;
  message?: string;
}

export interface AvailableAction {
  def: ActionDef;
  enabled: boolean;
  why?: string;
  err?: MistakeType;
}
