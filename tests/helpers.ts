import { expect } from 'vitest';
import type { World } from '../src/core/sim/World';

/** Ejecuta una acción y exige que sea válida. */
export function ok(w: World, id: string, action: string, choice?: string) {
  const r = w.perform(id, action, choice ? { choice } : {});
  if (!r.ok) throw new Error(`Se esperaba éxito en ${id}.${action}: [${r.code}] ${r.message}`);
  return r;
}

/** Ejecuta una acción y exige que sea rechazada. */
export function no(w: World, id: string, action: string, code?: string) {
  const r = w.perform(id, action);
  expect(r.ok, `Se esperaba rechazo en ${id}.${action}`).toBe(false);
  if (code) expect(r.code).toBe(code);
  return r;
}
