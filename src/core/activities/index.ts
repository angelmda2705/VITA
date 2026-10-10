import { scrambledEggs } from './scrambledEggs';
import { tireChange } from './tireChange';
import type { ActivityDef } from './types';

/** Catálogo de actividades curadas (las generadas se agregan en tiempo de ejecución). */
export const ACTIVITIES: ActivityDef[] = [tireChange, scrambledEggs];

export function activityById(id: string, extra: ActivityDef[] = []): ActivityDef | undefined {
  return [...ACTIVITIES, ...extra].find((a) => a.id === id);
}
