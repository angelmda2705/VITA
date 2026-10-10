import type { InstructorContext } from '../core/instructor/context';
import type { TradeGuide } from '../core/knowledge/types';

/** Cliente del proxy de IA del servidor. Si no está disponible, todo cae al modo local. */
export class AIClient {
  available = false;
  model: string | null = null;
  enabled = true;

  async probe(): Promise<void> {
    try {
      const r = await fetch('/api/health', { signal: AbortSignal.timeout(3000) });
      const j = await r.json();
      this.available = !!j.ai;
      this.model = j.model ?? null;
    } catch {
      this.available = false;
    }
  }

  get active(): boolean {
    return this.available && this.enabled;
  }

  private async post<T>(path: string, body: unknown, timeout = 60000): Promise<T | null> {
    if (!this.active) return null;
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
      if (!r.ok) return null;
      return (await r.json()) as T;
    } catch {
      return null;
    }
  }

  async instructor(question: string, context: InstructorContext): Promise<string | null> {
    const r = await this.post<{ text?: string }>('/api/instructor', { question, context });
    return r?.text ?? null;
  }

  async mission(request: string, catalog: string, rules: string, errors: string[] = []): Promise<unknown | null> {
    const r = await this.post<{ mission?: unknown }>('/api/generate-mission', { request, catalog, rules, errors }, 180000);
    return r?.mission ?? null;
  }

  async tradeGuide(name: string): Promise<TradeGuide | null> {
    const r = await this.post<{ guide?: Partial<TradeGuide> }>('/api/trade-guide', { name }, 120000);
    const g = r?.guide;
    if (!g || typeof g !== 'object' || typeof g.name !== 'string') return null;
    const arr = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
    const str = (x: unknown) => (typeof x === 'string' ? x.slice(0, 600) : '');
    return {
      id: 'ai_' + g.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      name: str(g.name),
      aliases: [],
      difficulty: (Math.min(5, Math.max(1, Math.round(Number(g.difficulty) || 3))) as TradeGuide['difficulty']),
      summary: str(g.summary),
      whatTheyDo: arr<string>(g.whatTheyDo).map(str).slice(0, 10),
      tools: arr<{ name: string; what: string }>(g.tools).map((t) => ({ name: str(t?.name), what: str(t?.what) })).slice(0, 12),
      concepts: arr<{ name: string; what: string }>(g.concepts).map((t) => ({ name: str(t?.name), what: str(t?.what) })).slice(0, 12),
      roadmap: arr<{ stage: string; goals: string[] }>(g.roadmap).map((s) => ({ stage: str(s?.stage), goals: arr<string>(s?.goals).map(str).slice(0, 8) })).slice(0, 6),
      safety: arr<string>(g.safety).map(str).slice(0, 8),
      realWorld: str(g.realWorld),
      generated: true,
    };
  }

  /** Guarda en el servidor (respaldo opcional del guardado local). */
  async saveRemote(slot: string, data: unknown): Promise<boolean> {
    try {
      const r = await fetch(`/api/save/${slot}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(5000) });
      return r.ok;
    } catch {
      return false;
    }
  }

  async loadRemote(slot: string): Promise<unknown | null> {
    try {
      const r = await fetch(`/api/save/${slot}`, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }
}
