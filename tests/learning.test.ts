import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/core/scenes';
import { ACTIVITIES } from '../src/core/activities';
import { ActivityRuntime } from '../src/core/activities/ActivityRuntime';
import { tireChange } from '../src/core/activities/tireChange';
import { Profile } from '../src/core/learning/Profile';
import { RuleInstructor } from '../src/core/instructor/RuleInstructor';
import { buildContext } from '../src/core/instructor/context';
import { buildCatalog, generateLocal, prepareMission, validateMission } from '../src/core/generator';
import { TEMPLATES } from '../src/core/generator/templates';
import { search, findTrade, genericTradeGuide, entry } from '../src/core/knowledge';
import { ENTRIES } from '../src/core/knowledge/entries';
import { createRegistry } from '../src/core/library';
import { ok } from './helpers';

function ask(w: ReturnType<typeof createWorld>, rt: ActivityRuntime | null, question: string, target: string | null, nearby: string[] = []) {
  const ins = new RuleInstructor();
  const ctx = buildContext({ world: w, runtime: rt, targetId: target, nearbyIds: nearby, level: 'intermedio' });
  return ins.answer({ question, ctx, world: w, runtime: rt, profile: new Profile(), activities: ACTIVITIES });
}

describe('Instructor local', () => {
  it('explica por qué no se puede quitar la rueda consultando el estado real', () => {
    const w = createWorld();
    const rt = new ActivityRuntime(tireChange, w, 'guided');
    rt.start();
    const a = ask(w, rt, '¿Por qué no puedo quitar la rueda?', 'wheel_fl', ['wheel_fl', 'car_1', 'lug_fl_0']);
    expect(a.intent).toBe('why_not');
    expect(a.text).toMatch(/birlo/);
    expect(a.text).toMatch(/apretado/);
  });

  it('no inventa acciones: el progreso refleja solo el registro', () => {
    const w = createWorld();
    const rt = new ActivityRuntime(tireChange, w, 'guided');
    rt.start();
    let a = ask(w, rt, '¿Qué he hecho hasta ahora?', null);
    expect(a.text).toMatch(/Aún no se registra ningún paso/);
    ok(w, 'car_1', 'examine');
    a = ask(w, rt, '¿Qué he hecho hasta ahora?', null);
    expect(a.text).toMatch(/Examinar el automóvil/);
    const doneLine = a.text.split('\n').find((l) => l.startsWith('Completado'))!;
    expect(doneLine).toBe('Completado (según el registro): Examinar el automóvil.');
  });

  it('da pistas progresivas y las cuenta', () => {
    const w = createWorld();
    const rt = new ActivityRuntime(tireChange, w, 'practice');
    rt.start();
    const a1 = ask(w, rt, '¿Qué hago ahora?', null);
    const a2 = ask(w, rt, 'dame una pista', null);
    expect(a1.text).toMatch(/Pista 1/);
    expect(a2.text).toMatch(/Pista 2/);
    expect(rt.hints).toBe(2);
  });

  it('explica las guardias de seguridad', () => {
    const w = createWorld();
    const rt = new ActivityRuntime(tireChange, w, 'guided');
    rt.start();
    ok(w, 'trunk_1', 'open');
    ok(w, 'jack_1', 'pickup');
    ok(w, 'lp_ok', 'place');
    const a = ask(w, rt, '¿por qué no puedo subir el gato?', 'jack_1', ['jack_1']);
    expect(a.text).toMatch(/freno de mano|lugar es seguro|calza/);
  });

  it('responde qué es un objeto con el Atlas', () => {
    const w = createWorld();
    const a = ask(w, null, '¿Qué es esto?', 'jack_1', ['jack_1']);
    expect(a.intent).toBe('what_is');
    expect(a.knowledge).toBe('gato');
  });

  it('dice dónde está un objeto', () => {
    const w = createWorld();
    w.setState('player', 'scene', 'taller');
    const a = ask(w, null, '¿Dónde está el gato?', null);
    expect(a.text).toMatch(/Cajuela/);
    expect(a.text).toMatch(/cerrado/);
  });
});

describe('Perfil y dominio', () => {
  it('terminar una actividad no equivale a dominarla', () => {
    const p = new Profile();
    const w = createWorld();
    const run = (mode: 'guided' | 'challenge') => {
      const rt = new ActivityRuntime(tireChange, w, mode);
      rt.start();
      // Procedimiento correcto mínimo:
      const seq: [string, string, string?][] = [
        ['car_1', 'examine'], ['wheel_fl', 'examine'], ['bay_1', 'evaluate', 'flat'], ['car_1', 'brake_on'], ['car_1', 'hazards_on'],
        ['trunk_1', 'open'], ['chock_1', 'pickup'], ['chock_rr', 'place'], ['wheel_fl', 'identify_fasteners', 'lugs'], ['wrench_1', 'pickup'],
        ['lug_fl_0', 'loosen'], ['lug_fl_2', 'loosen'], ['lug_fl_4', 'loosen'], ['lug_fl_1', 'loosen'], ['lug_fl_3', 'loosen'],
        ['jack_1', 'pickup'], ['lp_ok', 'place'], ['jack_1', 'raise'], ['jack_1', 'raise'],
        ['lug_fl_0', 'unscrew'], ['lug_fl_1', 'unscrew'], ['lug_fl_2', 'unscrew'], ['lug_fl_3', 'unscrew'], ['lug_fl_4', 'unscrew'],
        ['wheel_fl', 'remove'], ['trunk_1', 'store'], ['gauge_1', 'pickup'], ['wheel_spare', 'check_pressure'], ['rack_1', 'store'],
        ['wheel_spare', 'pickup'], ['hub_fl', 'place'],
        ['lug_fl_0', 'thread'], ['lug_fl_1', 'thread'], ['lug_fl_2', 'thread'], ['lug_fl_3', 'thread'], ['lug_fl_4', 'thread'],
        ['jack_1', 'lower'], ['jack_1', 'lower'],
      ];
      for (const [o, a, c] of seq) ok(w, o, a, c);
      w.equip('wrench_1');
      for (const i of [0, 2, 4, 1, 3]) ok(w, `lug_fl_${i}`, 'torque');
      ok(w, 'car_1', 'final_check');
      ok(w, 'trunk_1', 'store');
      ok(w, 'jack_1', 'pickup');
      ok(w, 'trunk_1', 'store');
      ok(w, 'chock_1', 'pickup');
      ok(w, 'rack_1', 'store');
      ok(w, 'trunk_1', 'close');
      expect(rt.status).toBe('complete');
      rt.answerQuiz(tireChange.quiz.map((q) => q.answer));
      const ev = rt.evaluate();
      rt.dispose();
      return p.record(ev);
    };
    run('guided');
    expect(p.activityState('cambio_llanta')).toBe('completada');
    expect(p.level('auto.montaje')).not.toBe('dominado');
    const r = run('challenge');
    expect(p.activityState('cambio_llanta')).toBe('dominada');
    expect(r.mastered.length).toBeGreaterThan(0);
    expect(p.level('auto.montaje')).toBe('dominado');
    expect(p.data.badges.some((b) => b.title.includes('Dominio'))).toBe(true);
  });

  it('recomienda según el desempeño observado', () => {
    const p = new Profile();
    p.data.attempts.push({ activity: 'cambio_llanta', title: 'x', mode: 'guided', score: 80, passed: true, completed: true, seconds: 100, hints: 0, mistakes: 1, safety: 1, comprehension: 1, at: 1 });
    p.data.errors['x'] = { type: 'safety', count: 1, lastAt: 1 };
    const recs = p.recommendations(ACTIVITIES);
    expect(recs[0].reason).toMatch(/seguridad/);
    expect(recs.some((r) => r.activity === 'cambio_llanta' && r.mode === 'practice')).toBe(true);
    expect(recs.some((r) => r.activity === 'huevos_mexicana')).toBe(true);
  });
});

describe('Generador de misiones', () => {
  it('rechaza objetos o acciones inexistentes', () => {
    const w = createWorld();
    const cat = buildCatalog(w);
    const v = validateMission(
      {
        title: 'Reparar bicicleta',
        scene: 'taller',
        steps: [
          { title: 'Tomar llave', target: 'wrench_1', action: 'pickup' },
          { title: 'Desmontar cadena', target: 'bike_chain', action: 'remove' },
          { title: 'Volar', target: 'car_1', action: 'fly' },
        ],
      },
      cat,
    );
    expect(v.ok).toBe(false);
    expect(v.issues.some((i) => i.message.includes('bike_chain'))).toBe(true);
    expect(v.issues.some((i) => i.message.includes('fly'))).toBe(true);
  });

  it('rechaza código o tipos inválidos', () => {
    const cat = buildCatalog(createWorld());
    expect(validateMission('function(){}', cat).ok).toBe(false);
    expect(validateMission([1, 2], cat).ok).toBe(false);
  });

  it('el ensayo en seco rechaza una secuencia imposible (elevar sin seguridad)', () => {
    const r = prepareMission(
      {
        title: 'Elevar el auto',
        scene: 'taller',
        steps: [
          { title: 'Abrir cajuela', target: 'trunk_1', action: 'open' },
          { title: 'Tomar gato', target: 'jack_1', action: 'pickup' },
          { title: 'Colocar gato', target: 'lp_ok', action: 'place' },
          { title: 'Subir', target: 'jack_1', action: 'raise' },
        ],
      },
      createWorld,
      ACTIVITIES,
    );
    expect(r.ok).toBe(false);
    expect(r.issues.map((i) => i.message).join(' ')).toMatch(/Subir/);
  });

  it('todas las plantillas locales pasan validación y ensayo en seco', () => {
    for (const t of TEMPLATES) {
      const r = prepareMission(t.spec, createWorld, ACTIVITIES);
      expect(r.issues.filter((i) => !i.path.startsWith('quiz')), t.spec.title).toEqual([]);
      expect(r.ok, t.spec.title).toBe(true);
    }
  });

  it('una misión generada se ejecuta y se completa con el motor de actividades', () => {
    const w = createWorld();
    const res = generateLocal('Quiero aprender a picar verduras', buildCatalog(w), ACTIVITIES);
    expect(res.spec).toBeDefined();
    const prep = prepareMission(res.spec, createWorld, ACTIVITIES);
    expect(prep.ok).toBe(true);
    const rt = new ActivityRuntime(prep.activity!, w, 'practice');
    rt.start();
    expect(rt.status).toBe('active');
    expect(rt.def.generated).toBe(true);
  });

  it('explica la limitación cuando no hay componentes', () => {
    const w = createWorld();
    const res = generateLocal('Quiero aprender a pilotear un helicóptero', buildCatalog(w), ACTIVITIES);
    expect(res.spec).toBeUndefined();
    expect(res.unsupported?.reason).toBeTruthy();
    expect(res.unsupported?.alternatives.length).toBeGreaterThan(0);
  });
});

describe('Atlas del Saber', () => {
  it('cada arquetipo con conocimiento apunta a una entrada existente', () => {
    const reg = createRegistry();
    for (const a of reg.archetypes.values()) {
      if (a.knowledge) expect(entry(a.knowledge), `${a.id} → ${a.knowledge}`).toBeDefined();
    }
  });
  it('ids únicos', () => {
    const ids = ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('busca el curso de motores', () => {
    const hits = search('cómo se construye un motor');
    expect(hits.some((h) => h.kind === 'course' && h.item.id === 'curso_motor')).toBe(true);
  });
  it('encuentra oficios y genera guía honesta para oficios no curados', () => {
    expect(findTrade('quiero ser soldador')?.id).toBe('soldador');
    const g = genericTradeGuide('apicultor');
    expect(g.generated).toBe(true);
    expect(g.summary).toMatch(/no tiene contenido revisado/);
  });
});
