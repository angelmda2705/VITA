import type { RuntimeSnapshot } from '../activities/ActivityRuntime';
import type { ProfileData } from '../learning/Profile';
import type { MissionSpec } from '../generator/schema';
import type { WorldSnapshot } from '../sim/World';

export const SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  savedAt: number;
  world: WorldSnapshot;
  activity: RuntimeSnapshot | null;
  generated: MissionSpec[];
  profile: ProfileData;
  player: { scene: string; p: [number, number, number]; yaw: number };
  hour: number;
}

/** Valida la forma mínima de una partida guardada (datos posiblemente corruptos o antiguos). */
export function parseSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<SaveData>;
  if (s.version !== SAVE_VERSION) return null;
  if (!s.world || !Array.isArray(s.world.instances) || !s.profile || !s.player) return null;
  if (!Array.isArray(s.player.p) || s.player.p.length !== 3) return null;
  return {
    version: SAVE_VERSION,
    savedAt: Number(s.savedAt) || Date.now(),
    world: s.world,
    activity: s.activity ?? null,
    generated: Array.isArray(s.generated) ? s.generated : [],
    profile: s.profile,
    player: s.player,
    hour: Number.isFinite(s.hour) ? Number(s.hour) : 9,
  };
}

export interface Storage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const SAVE_KEY = 'vita.save.v1';

export function writeSave(store: Storage, data: SaveData): void {
  store.set(SAVE_KEY, JSON.stringify(data));
}

export function readSave(store: Storage): SaveData | null {
  const txt = store.get(SAVE_KEY);
  if (!txt) return null;
  try {
    return parseSave(JSON.parse(txt));
  } catch {
    return null;
  }
}
