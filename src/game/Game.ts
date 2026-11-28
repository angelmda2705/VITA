import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { assetsIdle, initAssets } from './art/assets';
import { GestureController } from './Gesture';
import { TALLER } from '../core/scenes/taller';
import { ACTIVITIES, activityById } from '../core/activities';
import { ActivityRuntime } from '../core/activities/ActivityRuntime';
import type { ActivityDef, Evaluation, Mode } from '../core/activities/types';
import { buildCatalog, catalogForPrompt, generateLocal, prepareMission, type MissionSpec } from '../core/generator';
import { buildContext, type Verbosity } from '../core/instructor/context';
import { RuleInstructor, type InstructorAnswer } from '../core/instructor/RuleInstructor';
import { Profile, emptyProfile } from '../core/learning/Profile';
import { SAVE_KEY, SAVE_VERSION, parseSave, readSave, writeSave, type SaveData, type Storage } from '../core/persistence/SaveSystem';
import { createWorld } from '../core/scenes';
import type { ActionResult, ChoiceDef } from '../core/sim/types';
import type { World } from '../core/sim/World';
import { LANDMARKS, ZONES, citySpawn } from '../core/world/cityLayout';
import { AIClient } from './ai';
import { Audio } from './Audio';
import { Environment } from './env/Environment';
import { DEFAULT_BINDINGS, Input, type ActionName } from './Input';
import { Interaction } from './Interaction';
import { CameraRig } from './player/CameraRig';
import { Player } from './player/Player';
import { type NpcView } from './views/factories';
import { ViewManager } from './views/ViewManager';
import { buildCity, type CityBuild } from './world/CityBuilder';
import type { CollisionWorld } from './world/Collision';
import { buildCocina, buildTaller, type InteriorBuild } from './world/interiors';
import { EXTRA_INTERIORS } from './world/interiorsExtra';
import { Life } from './world/Life';
import type { UI } from '../ui/UI';

export interface Settings {
  bindings: Record<ActionName, string>;
  sensitivity: number;
  invertY: boolean;
  quality: 'low' | 'medium' | 'high';
  textScale: number;
  highContrast: boolean;
  reduceMotion: boolean;
  volume: number;
  ambience: number;
  /** Minutos de juego por segundo real. */
  timeScale: number;
  level: Verbosity;
  useAI: boolean;
  showLabels: boolean;
  /** Realizar las acciones de herramienta con gestos medidos (girar, bombear, dar par). */
  gestures: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  bindings: { ...DEFAULT_BINDINGS },
  sensitivity: 1,
  invertY: false,
  quality: 'medium',
  textScale: 1,
  highContrast: false,
  reduceMotion: false,
  volume: 0.7,
  ambience: 0.5,
  timeScale: 1,
  level: 'intermedio',
  useAI: true,
  showLabels: true,
  gestures: true,
};

const SETTINGS_KEY = 'vita.settings.v1';

export const localStore: Storage = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* almacenamiento no disponible */
    }
  },
  remove: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* noop */
    }
  },
};

interface Area {
  id: string;
  scene: THREE.Scene;
  collision: CollisionWorld;
  outdoor: boolean;
  interior?: InteriorBuild;
}

/** Orquestador: simulación + render + entrada + interacción + aprendizaje. */
export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 1200);
  private composer!: EffectComposer;
  private renderPass!: RenderPass;
  private bloom!: UnrealBloomPass;
  private gtao: GTAOPass | null = null;
  readonly gesture: GestureController;
  private gestureSpin: { id: string; rad: number } | null = null;
  private gestureSfxDeg = 0;
  readonly input: Input;
  readonly rig: CameraRig;
  readonly player = new Player();
  readonly audio = new Audio();
  readonly ai = new AIClient();
  readonly instructor = new RuleInstructor();
  world!: World;
  profile = new Profile();
  views!: ViewManager;
  interaction!: Interaction;
  runtime: ActivityRuntime | null = null;
  generated: { spec: MissionSpec; def: ActivityDef }[] = [];
  settings: Settings = structuredClone(DEFAULT_SETTINGS);
  hour = 9;
  private cityScene = new THREE.Scene();
  env!: Environment;
  private city: CityBuild | null = null;
  private life: Life | null = null;
  private interiors = new Map<string, InteriorBuild>();
  area!: Area;
  ui!: UI;
  running = false;
  paused = true;
  closeUp = false;
  private mouse = new THREE.Vector2();
  private mouseOverCanvas = false;
  private clock = new THREE.Clock();
  private autosaveT = 0;
  private helpT = 0;
  private lastHint = '';
  private actionUntil = 0;
  fps = 60;
  private fpsAcc = 0;
  private fpsN = 0;
  private transitioning = false;
  private talkingTo: string | null = null;
  /** Cámara cinematográfica de fondo del menú principal. */
  menuCam = false;
  readonly availableScenes = new Set(['ciudad', 'taller', 'cocina', ...Object.keys(EXTRA_INTERIORS)]);

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    initAssets(this.renderer);
    this.gesture = new GestureController(document.body);
    this.gesture.onTurn = (deg, def) => {
      if (deg - this.gestureSfxDeg >= 30) {
        this.gestureSfxDeg = deg;
        this.audio.sfx(def.kind === 'crank' ? 'jack' : 'ratchet');
        this.player.act('crank', 0.4);
      }
      if (this.gestureSpin) this.gestureSpin.rad = ((def.dir === 'cw' ? -1 : 1) * deg * Math.PI) / 180;
    };
    const gestureKeys = (down: boolean) => (e: KeyboardEvent) => {
      if (this.gesture.active && this.gesture.key(down, e.code, 1 / 60)) e.preventDefault();
    };
    window.addEventListener('keydown', gestureKeys(true));
    window.addEventListener('keyup', gestureKeys(false));
    this.input = new Input(canvas);
    this.rig = new CameraRig(this.camera);
    this.loadSettings();
    window.addEventListener('resize', () => this.resize());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.mouseOverCanvas = true;
    });
    canvas.addEventListener('click', () => {
      if (this.paused) return;
      this.audio.init();
      if (this.closeUp) {
        if (this.interaction.target) this.openActions();
        return;
      }
      if (this.rig.mode === 'first' && !this.ui.anyOpen()) this.input.lockPointer();
    });
    this.player.onStep = () => this.audio.sfx('step');
  }

  // ───────────────────────── arranque ─────────────────────────

  async boot(ui: UI, onProgress: (p: number, msg: string) => void): Promise<void> {
    this.ui = ui;
    onProgress(0.1, 'Preparando el render…');
    this.setupComposer();
    this.resize();
    onProgress(0.25, 'Levantando la ciudad…');
    await nextFrame();
    this.env = new Environment(this.cityScene);
    this.city = buildCity();
    this.cityScene.add(this.city.group);
    onProgress(0.6, 'Llenando las calles de vida…');
    await nextFrame();
    this.life = new Life();
    this.life.onGreet = (t) => this.ui.toast(`Peatón: ${t}`, 'info', 1800);
    this.cityScene.add(this.life.group);
    onProgress(0.75, 'Conectando con el instructor…');
    this.ai.enabled = this.settings.useAI;
    await this.ai.probe();
    onProgress(0.85, 'Cargando el motor de objetos…');
    this.newWorld();
    this.applySettings();
    // El menú se muestra sobre el taller real (recorrido de cámara alrededor del auto).
    this.enterScene('taller', undefined, undefined, true);
    this.renderer.info.autoReset = false;
    onProgress(1, 'Listo');
    this.running = true;
    this.clock.start();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private setupComposer(): void {
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.cityScene, this.camera);
    this.composer.addPass(this.renderPass);
    // Oclusión ambiental (sombras de contacto) para los interiores realistas.
    this.gtao = new GTAOPass(this.cityScene, this.camera, window.innerWidth, window.innerHeight);
    this.gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1, scale: 1 });
    this.gtao.blendIntensity = 0.85;
    this.gtao.enabled = false;
    this.composer.addPass(this.gtao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.32, 0.55, 0.88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = this.settings.quality === 'low' ? Math.min(1, window.devicePixelRatio) * 0.8 : this.settings.quality === 'medium' ? Math.min(1.5, window.devicePixelRatio) : Math.min(2, window.devicePixelRatio);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(pr);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Crea el mundo de simulación desde cero. */
  private newWorld(): void {
    this.world = createWorld();
    this.views = new ViewManager(this.world, this.player);
    this.interaction = new Interaction(this.world, this.views, this.player, this.camera);
    this.world.on((e) => this.onWorldEvent(e));
  }

  startNew(): void {
    this.menuCam = false;
    this.runtime?.dispose();
    this.runtime = null;
    this.newWorld();
    this.profile = new Profile(emptyProfile());
    this.generated = [];
    this.hour = 9;
    const sp = citySpawn(null);
    this.enterScene('ciudad', [sp.x, 0, sp.z], sp.yaw, true);
    this.setPaused(false);
    this.ui.toast('Bienvenido a VITA. Camina con WASD, mira con el ratón y acércate a las puertas brillantes. Pulsa H para hablar con el instructor.', 'info', 7000);
    this.save(true);
  }

  /** Inicio directo de la experiencia principal: el taller y el cambio de llanta guiado. */
  startFlagship(): void {
    this.menuCam = false;
    this.runtime?.dispose();
    this.runtime = null;
    this.newWorld();
    this.profile = new Profile(emptyProfile());
    this.generated = [];
    this.hour = 9;
    this.enterScene('taller', [-0.6, 0, 3.6], Math.PI * 0.85, true);
    this.setPaused(false);
    this.save(true);
  }

  hasSave(): boolean {
    return !!readSave(localStore);
  }

  async continueGame(): Promise<boolean> {
    let data = readSave(localStore);
    if (!data) data = parseSave(await this.ai.loadRemote('default'));
    if (!data) return false;
    this.menuCam = false;
    this.applySave(data);
    this.setPaused(false);
    this.ui.toast('Partida recuperada.', 'success');
    return true;
  }

  // ───────────────────────── escenas ─────────────────────────

  private getInterior(id: string): InteriorBuild | null {
    let it = this.interiors.get(id);
    if (!it) {
      if (id === 'taller') it = buildTaller();
      else if (id === 'cocina') it = buildCocina();
      else if (EXTRA_INTERIORS[id]) it = EXTRA_INTERIORS[id]();
      else return null;
      this.interiors.set(id, it);
    }
    return it;
  }

  enterScene(id: string, pos?: [number, number, number], yaw?: number, instant = false): void {
    const go = () => {
      let area: Area;
      if (id === 'ciudad') {
        area = { id, scene: this.cityScene, collision: this.city!.collision, outdoor: true };
      } else {
        const it = this.getInterior(id);
        if (!it) {
          this.ui.toast('Este espacio aún está en construcción.', 'warn');
          return;
        }
        area = { id, scene: it.scene, collision: it.collision, outdoor: false, interior: it };
        const low = this.settings.quality === 'low';
        it.scene.traverse((o) => {
          if ((o as THREE.RectAreaLight).isRectAreaLight) o.visible = !low;
        });
      }
      this.area = area;
      this.env.setOutdoor(area.outdoor);
      this.renderPass.scene = area.scene;
      if (this.gtao) {
        this.gtao.scene = area.scene;
        this.gtao.enabled = !area.outdoor && this.settings.quality !== 'low' && area.id === 'taller';
      }
      // Interiores realistas: respuesta tonal fotográfica (AgX). La ciudad conserva su estilo.
      this.renderer.toneMapping = area.id === 'taller' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = area.id === 'taller' ? 1.1 : 1.05;
      area.scene.add(this.player.root);
      area.scene.add(this.interaction.marker);
      this.world.setState('player', 'scene', id);
      this.views.setScene(id, area.scene);
      this.views.setAnchors(area.interior?.anchors ?? {});
      const sp = pos ?? (area.interior ? area.interior.spawn.p : [0, 0, 0]);
      const sy = yaw ?? (area.interior ? area.interior.spawn.yaw : 0);
      this.player.place(sp[0], sp[1], sp[2], sy);
      this.rig.yaw = sy + Math.PI;
      this.rig.pitch = 0.3;
      this.rig.exitFocus();
      this.closeUp = false;
      this.ui.setCloseUp(false);
      this.rig.snap();
      this.audio.ambience(area.outdoor ? 'city' : area.interior?.ambience ?? 'city');
      this.ui.setLocation(id);
    };
    if (instant) go();
    else {
      if (this.transitioning) return;
      this.transitioning = true;
      this.ui.fade(true, () => {
        go();
        this.ui.fade(false, () => (this.transitioning = false));
      });
    }
  }

  /** Viaje entre escenas solicitado por una puerta de la simulación. */
  private travel(to: string, fromScene: string): void {
    if (!this.availableScenes.has(to)) {
      this.ui.toast('Este espacio aún está en construcción.', 'warn');
      return;
    }
    if (to === 'ciudad') {
      const sp = citySpawn(fromScene);
      this.enterScene('ciudad', [sp.x, 0, sp.z], sp.yaw);
    } else this.enterScene(to);
    this.save(true);
  }

  // ───────────────────────── bucle ─────────────────────────

  private frame(): void {
    const real = this.clock.getDelta();
    const dt = Math.min(0.05, real);
    this.fpsAcc += real;
    this.fpsN++;
    if (this.fpsAcc > 0.5) {
      this.fps = this.fpsN / this.fpsAcc;
      this.fpsAcc = 0;
      this.fpsN = 0;
    }
    if (!this.area) {
      this.input.endFrame();
      return;
    }
    this.renderer.info.reset();
    if (!this.paused) this.update(dt);
    else this.views.sync(0);
    // Cámara y entorno siguen actualizándose aunque esté en pausa (para el fondo del menú).
    this.env.update(this.hour, this.player.pos, this.paused ? 0 : dt);
    (this.city?.water.material as THREE.ShaderMaterial).uniforms.time.value += dt;
    (this.city?.water.material as THREE.ShaderMaterial).uniforms.night.value = this.env.night;
    for (const p of this.city?.lightPools ?? []) (p.material as THREE.MeshBasicMaterial).opacity = this.env.night * 0.55;
    if (this.menuCam && this.area.id === 'taller') {
      // Recorrido cinematográfico lento alrededor del auto de práctica.
      const t = this.clock.elapsedTime * 0.12;
      const C = TALLER.car.p;
      this.camera.position.set(C[0] + Math.cos(t) * 5.2, 1.35 + Math.sin(t * 0.7) * 0.25, C[2] + Math.sin(t) * 5.2);
      this.camera.lookAt(C[0] + 0.6, 0.75, C[2]);
      this.area.interior?.update?.(dt, this.clock.elapsedTime);
    } else if (this.menuCam) {
      // Recorrido aéreo lento sobre la avenida y la plaza.
      const t = this.clock.elapsedTime * 0.05;
      const c = new THREE.Vector3(-40 + Math.sin(t) * 30, 0, 0);
      this.camera.position.set(c.x + Math.cos(t * 1.3) * 45, 22 + Math.sin(t * 2) * 4, c.z + Math.sin(t * 1.3) * 45);
      this.camera.lookAt(c.x, 4, c.z);
      this.life?.update(dt, this.hour, new THREE.Vector3(9999, 0, 9999), this.city!.collision, true);
      this.hour = (this.hour + dt * 0.02) % 24;
    } else if (this.paused) this.rig.update(dt, this.input, this.player.pos, this.area.collision, 1.55);
    this.composer.render();
    this.input.endFrame();
  }

  private update(dt: number): void {
    const inp = this.input;
    inp.uiCapture = this.ui.capturesInput() || this.gesture.active;
    this.gesture.update(dt);
    // Tiempo del día.
    this.hour = (this.hour + (dt * this.settings.timeScale) / 60) % 24;
    this.world.setState('player', 'hour', Math.floor(this.hour));

    this.handleKeys();

    // Jugador y cámara.
    const firstPerson = this.rig.mode === 'first';
    this.player.root.visible = !firstPerson && !this.closeUp;
    if (!this.closeUp) this.player.update(dt, inp, this.rig.yaw, this.area.collision, firstPerson);
    else this.player.char.update(dt);
    this.rig.update(dt, inp, this.player.pos, this.area.collision, this.player.char.heightM * 0.93);

    // Simulación.
    this.world.tick(dt);
    this.runtime?.update();
    this.views.sync(dt);
    if (this.gestureSpin) {
      const v = this.views.views.get(this.gestureSpin.id);
      if (v) v.obj.rotation.x += this.gestureSpin.rad;
    }
    this.interaction.focusIds = new Set(this.runtime && this.runtime.mode === 'guided' ? this.runtime.current()?.focus ?? [] : []);
    this.interaction.update(dt, this.closeUp && this.mouseOverCanvas ? this.mouse : null, this.closeUp);
    this.life?.update(dt, this.hour, this.player.pos, this.city!.collision, this.area.outdoor);
    this.area.interior?.update?.(dt, this.clock.elapsedTime);
    for (const [id] of this.views.views) {
      const v = this.views.views.get(id) as NpcView;
      if (v.char) {
        v.talking = this.talkingTo === id;
        // Los instructores miran al jugador cuando está cerca.
        const d = v.obj.position.distanceTo(this.player.pos);
        if (d < 4 && v.obj.parent === this.area.scene) v.obj.rotation.y = Math.atan2(this.player.pos.x - v.obj.position.x, this.player.pos.z - v.obj.position.z);
      }
    }
    this.audio.tick(dt, this.area.outdoor, this.env.night, this.area.outdoor && this.player.pos.x > 95);
    if (this.area.outdoor) this.audio.ambience(this.player.pos.x > 100 ? 'beach' : 'city');

    // Ayuda proactiva en modo práctica.
    this.helpT -= dt;
    if (this.runtime && this.helpT <= 0) {
      const need = this.runtime.needsHelp();
      if (need) {
        this.helpT = 25;
        const h = this.runtime.hint(true);
        if (h && h.text !== this.lastHint) {
          this.lastHint = h.text;
          this.ui.instructorSay(`Parece que ${need === 'errors' ? 'hay dificultades' : 'llevas un rato sin avanzar'}. Pista: ${h.text}`, 'local');
        }
      }
    }
    this.ui.update(dt);
    this.autosaveT += dt;
    if (this.autosaveT > 60) {
      this.autosaveT = 0;
      this.save(true);
    }
  }

  private handleKeys(): void {
    const inp = this.input;
    if (inp.uiCapture) return;
    if (inp.hit('interact')) this.openActions();
    if (inp.hit('next')) this.interaction.next();
    if (inp.hit('whatIs') && this.interaction.target) this.whatIs(this.interaction.target.inst.id);
    if (inp.hit('drop')) this.drop();
    if (inp.hit('view')) this.toggleView();
    if (inp.hit('focus')) this.toggleCloseUp();
    if (inp.hit('inventory')) this.ui.toggle('inventory');
    if (inp.hit('missions')) this.ui.toggle('missions');
    if (inp.hit('map')) this.ui.toggle('map');
    if (inp.hit('progress')) this.ui.toggle('progress');
    if (inp.hit('instructor')) this.ui.toggle('instructor');
    if (inp.hit('atlas')) this.ui.toggle('atlas');
    if (inp.hit('generator')) this.ui.toggle('generator');
    for (let i = 1; i <= 9; i++) {
      if (inp.hitCode('Digit' + i)) this.equipSlot(i - 1);
    }
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.input.enabled = !p;
    if (p) this.input.unlockPointer();
    this.clock.getDelta();
  }

  // ───────────────────────── interacción ─────────────────────────

  equipSlot(i: number): void {
    const id = this.world.inventory[i];
    if (!id) return;
    if (!this.world.equip(id)) this.ui.toast('Tienes las manos ocupadas con un objeto voluminoso. Suéltalo (G) primero.', 'warn');
    else this.audio.sfx('ui');
  }

  drop(): void {
    const h = this.world.held();
    if (!h) return;
    const p = this.player.pos;
    const f = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw)).multiplyScalar(0.7);
    const g = this.area.collision.ground(p.x + f.x, p.z + f.z);
    this.player.act('place', 0.5);
    this.world.drop(this.area.id, [p.x + f.x, g + (this.world.archOf(h).bulky ? 0.1 : 0.02), p.z + f.z], this.player.yaw);
    this.audio.sfx('place');
  }

  toggleView(): void {
    if (this.closeUp) this.toggleCloseUp();
    this.rig.mode = this.rig.mode === 'first' ? 'third' : 'first';
    if (this.rig.mode === 'first') this.input.lockPointer();
    else this.input.unlockPointer();
    this.ui.toast(this.rig.mode === 'first' ? 'Cámara en primera persona' : 'Cámara en tercera persona', 'info', 1500);
  }

  /** Vista cercana para tareas delicadas: la cámara encuadra la zona y el ratón apunta. */
  toggleCloseUp(): void {
    if (this.closeUp) {
      this.closeUp = false;
      this.rig.exitFocus();
      this.ui.setCloseUp(false);
      return;
    }
    // Buscar el objeto cercano con encuadre definido (la rueda, la tabla, la hornilla…).
    const cands = [this.interaction.target, ...this.interaction.candidates].filter(Boolean);
    for (const c of cands) {
      let v = this.views.views.get(c!.inst.id);
      let cu = v?.closeUp?.();
      if (!cu && c!.inst.loc.t === 'slot') {
        v = this.views.views.get(c!.inst.loc.slot);
        cu = v?.closeUp?.();
      }
      if (!cu) {
        // Las piezas montadas en un cubo (birlos, rueda) usan el encuadre del cubo.
        const hub = c!.inst.params.hub ?? (c!.inst.loc.t === 'slot' ? c!.inst.loc.slot : undefined);
        if (hub) cu = this.views.views.get(hub)?.closeUp?.() ?? undefined;
      }
      if (cu) {
        this.closeUp = true;
        this.input.unlockPointer();
        this.rig.setFocus(cu.pos, cu.look);
        this.ui.setCloseUp(true);
        return;
      }
    }
    // Encuadre genérico: acercar la cámara al objetivo.
    const t = this.interaction.target;
    if (t) {
      const dir = new THREE.Vector3().subVectors(this.camera.position, t.point).setY(0).normalize();
      this.closeUp = true;
      this.input.unlockPointer();
      this.rig.setFocus(t.point.clone().addScaledVector(dir, 1.1).add(new THREE.Vector3(0, 0.6, 0)), t.point);
      this.ui.setCloseUp(true);
    } else this.ui.toast('No hay nada cerca para ver de cerca.', 'info', 1500);
  }

  /** E: abre el menú de acciones del objetivo (o ejecuta directamente si solo hay una). */
  openActions(): void {
    const t = this.interaction.target;
    if (!t || performance.now() < this.actionUntil) return;
    const acts = this.world.actionsFor(t.inst.id);
    if (acts.length === 1 && !acts[0].def.choice) {
      this.perform(t.inst.id, acts[0].def.id);
      return;
    }
    this.input.unlockPointer();
    this.ui.showActionMenu(t.inst.id, t.inst.name, this.statusOf(t.inst.id), acts, (actionId) => this.perform(t.inst.id, actionId));
  }

  statusOf(id: string): string {
    const inst = this.world.get(id);
    if (!inst) return '';
    return this.world.archOf(inst).status?.(inst.state) ?? '';
  }

  /** Ejecuta una acción en la simulación y la representa (animación, sonido, mensajes). */
  perform(instId: string, actionId: string, choice?: string, input?: number): ActionResult {
    const inst = this.world.get(instId)!;
    const def = this.world.archOf(inst).actions.find((a) => a.id === actionId);
    // Acciones con gesto: si las reglas lo permiten, el usuario las realiza con la mano (medido).
    if (def?.gesture && input === undefined && this.settings.gestures && !this.gesture.active) {
      const avail = this.world.actionsFor(instId).find((a) => a.def.id === actionId);
      const guard = this.world.guard?.(this.world, inst, def);
      if (avail?.enabled && !guard?.block) {
        this.gestureSpin = { id: instId, rad: 0 };
        this.gestureSfxDeg = 0;
        const v0 = this.views.views.get(instId);
        if (v0) {
          const p = v0.focusPoint(new THREE.Vector3());
          this.player.faceTowards(p.x, p.z);
        }
        this.gesture.start(
          def.gesture,
          (r) => {
            this.gestureSpin = null;
            this.perform(instId, actionId, choice, r.value);
          },
          () => {
            this.gestureSpin = null;
            this.ui.toast('Gesto cancelado.', 'info', 1500);
          },
        );
        return { ok: false, code: 'needs_choice', message: def.gesture.prompt, events: [] };
      }
    }
    const res = this.world.perform(instId, actionId, { ...(choice ? { choice } : {}), ...(input !== undefined ? { input } : {}) });
    if (res.code === 'needs_choice' && res.choice) {
      this.ui.showChoice(inst.name, res.choice as ChoiceDef, (opt) => this.perform(instId, actionId, opt));
      return res;
    }
    const v = this.views.views.get(instId);
    if (v) {
      const p = v.focusPoint(new THREE.Vector3());
      if (this.player.pos.distanceTo(p) > 0.4) this.player.faceTowards(p.x, p.z);
    }
    if (res.ok) {
      this.actionUntil = performance.now() + Math.min(350, (def?.duration ?? 0.3) * 600);
      if (def?.anim) this.player.act(def.anim, def.duration ?? 0.6);
      if (def?.sfx) this.audio.sfx(def.sfx);
      if (def?.sfx === 'water' || def?.anim === 'wash') (v as unknown as { splash?: () => void })?.splash?.();
      if (!def?.info || def.choice) this.ui.toast(res.message, res.choice ? 'info' : 'success');
      else if (actionId !== 'enter' && actionId !== 'talk' && actionId !== 'read' && actionId !== 'manual') this.ui.toast(res.message, 'info', 2500);
    } else if (res.code === 'invalid') {
      this.ui.toast(res.message, 'warn');
    } else {
      this.audio.sfx(res.code === 'guard' ? 'warning' : 'error');
      this.player.act('inspect', 0.6);
      this.rig.shake = res.code === 'guard' ? 0.06 : 0.02;
      this.ui.toast(res.message, res.code === 'guard' ? 'danger' : 'warn', 6500);
      if (this.runtime && (res.mistake?.type === 'safety' || res.code === 'guard')) this.ui.flashHalt(res.message);
    }
    this.ui.refreshHud();
    return res;
  }

  whatIs(id: string): void {
    const inst = this.world.get(id);
    if (!inst) return;
    const k = this.world.archOf(inst).knowledge;
    this.ui.showKnowledge(k ?? null, inst.name, this.statusOf(id));
  }

  private onWorldEvent(e: { type: string; obj?: string; data?: Record<string, unknown> }): void {
    switch (e.type) {
      case 'travel':
        this.travel(String(e.data?.to), this.area.id);
        break;
      case 'talk':
        if (e.obj) this.talk(e.obj);
        break;
      case 'manual':
        this.ui.showKnowledge('manual_vita1', 'Manual del VITA-1', 'Vehículo ficticio de entrenamiento');
        break;
      case 'read': {
        const topic = e.obj ? this.world.get(e.obj)?.params.topic : undefined;
        if (topic?.startsWith('zona:')) {
          const z = ZONES.find((zz) => zz.id === topic.slice(5));
          if (z) this.ui.showZone(z);
        } else this.ui.showKnowledge(topic ?? null, e.obj ? this.world.get(e.obj)!.name : '', '');
        break;
      }
      case 'timer_done':
        this.audio.sfx('ring');
        this.ui.toast('⏰ ¡El temporizador terminó!', 'info');
        break;
      case 'served':
        this.audio.sfx('serve');
        break;
      case 'flat_identified':
        this.audio.sfx('success');
        break;
    }
  }

  // ───────────────────────── personajes ─────────────────────────

  talk(npcId: string): void {
    const npc = this.world.get(npcId);
    if (!npc) return;
    this.talkingTo = npcId;
    this.audio.sfx('talk');
    const persona = npc.params.persona;
    const acts = this.allActivities().filter((a) => a.giver === npcId || (persona === 'guia' && false));
    this.input.unlockPointer();
    this.ui.showDialogue(npc.name, persona ?? '', acts, () => (this.talkingTo = null));
  }

  // ───────────────────────── actividades ─────────────────────────

  allActivities(): ActivityDef[] {
    return [...ACTIVITIES, ...this.generated.map((g) => g.def)];
  }

  startActivity(id: string, mode: Mode): void {
    const def = activityById(id, this.generated.map((g) => g.def));
    if (!def) return;
    this.runtime?.dispose();
    const go = () => {
      this.runtime = new ActivityRuntime(def, this.world, mode);
      this.runtime.onChange = () => this.onRuntimeChange();
      this.runtime.start();
      this.profile.markStarted(def.id);
      this.lastHint = '';
      this.helpT = 20;
      this.ui.activityStarted(def, mode);
      this.audio.sfx('success');
      this.save(true);
    };
    if (this.area.id !== def.scene) {
      this.enterScene(def.scene);
      setTimeout(go, 700);
    } else go();
  }

  private lastStatus = '';
  private onRuntimeChange(): void {
    const rt = this.runtime;
    if (!rt) return;
    this.ui.refreshObjectives();
    if (rt.status === 'halted' && this.lastStatus !== 'halted' && rt.hazard) {
      this.audio.sfx('warning');
      this.ui.flashHalt(rt.hazard.message);
    }
    if (rt.status === 'complete' && this.lastStatus !== 'complete') {
      this.audio.sfx('complete');
      this.player.act('cheer', 1.6);
      setTimeout(() => this.ui.showQuiz(rt.def, (answers) => this.finishActivity(answers)), 900);
    }
    this.lastStatus = rt.status;
  }

  finishActivity(answers: number[] | null): Evaluation | null {
    const rt = this.runtime;
    if (!rt) return null;
    if (answers) rt.answerQuiz(answers);
    const ev = rt.evaluate();
    const rec = this.profile.record(ev);
    rt.dispose();
    this.runtime = null;
    this.ui.showEvaluation(ev, rec.newBadges, rec.mastered);
    this.ui.refreshObjectives();
    this.save(true);
    return ev;
  }

  abandonActivity(): void {
    if (!this.runtime) return;
    const ev = this.runtime.evaluate();
    this.profile.record({ ...ev, completed: false, passed: false });
    this.runtime.dispose();
    this.runtime.status = 'abandoned';
    this.runtime = null;
    this.ui.refreshObjectives();
    this.ui.toast('Actividad abandonada. Puedes repetirla cuando quieras.', 'info');
    this.save(true);
  }

  requestHint(): void {
    if (!this.runtime) return;
    const a = this.instructor.answer({ question: '¿Qué hago ahora?', ctx: this.context(), world: this.world, runtime: this.runtime, profile: this.profile, activities: this.allActivities() });
    this.ui.instructorSay(a.text, 'local');
    this.ui.refreshObjectives();
  }

  // ───────────────────────── instructor ─────────────────────────

  context() {
    return buildContext({
      world: this.world,
      runtime: this.runtime,
      targetId: this.interaction?.target?.inst.id ?? null,
      nearbyIds: this.interaction?.candidates.map((c) => c.inst.id) ?? [],
      level: this.settings.level,
      skills: Object.fromEntries(Object.keys(this.profile.data.skills).map((k) => [k, this.profile.level(k)])),
    });
  }

  /** Pregunta al instructor: intenciones con estado → reglas (exactas); preguntas abiertas → IA si existe. */
  async ask(question: string): Promise<InstructorAnswer> {
    const ctx = this.context();
    const local = this.instructor.answer({ question, ctx, world: this.world, runtime: this.runtime, profile: this.profile, activities: this.allActivities() });
    const grounded = ['why_not', 'hint', 'progress', 'mistakes', 'where', 'quiz', 'status', 'object_state'].includes(local.intent);
    if (grounded || !this.ai.active) {
      if (local.countedHint) this.ui.refreshObjectives();
      return local;
    }
    const text = await this.ai.instructor(question, this.context());
    if (!text) return local;
    return { text, source: 'ai', intent: 'ai', basedOn: ['contexto de la simulación enviado al modelo'] };
  }

  // ───────────────────────── generador de misiones ─────────────────────────

  async generateMission(request: string): Promise<{ ok: boolean; message: string; def?: ActivityDef; spec?: MissionSpec; issues?: string[]; existing?: ActivityDef[]; source: 'ai' | 'local' }> {
    const cat = buildCatalog(this.world);
    const curated = ACTIVITIES;
    let source: 'ai' | 'local' = 'local';
    let raw: unknown = null;
    const local = generateLocal(request, cat, this.allActivities());
    if (this.ai.active) {
      const rules = curated.map((a) => `Escenario ${a.scene}: ${a.guards.map((g) => g.message).join(' | ')}`).join('\n');
      let errors: string[] = [];
      for (let attempt = 0; attempt < 2; attempt++) {
        raw = await this.ai.mission(request, catalogForPrompt(cat), rules, errors);
        if (!raw) break;
        const r = raw as { steps?: unknown[]; missing?: string[]; summary?: string };
        if (Array.isArray(r.steps) && r.steps.length === 0) {
          return { ok: false, source: 'ai', message: `No es posible simular esto con los componentes actuales. ${r.summary ?? ''}`, issues: (r.missing ?? []).map((m) => `Falta: ${m}`), existing: local.existing };
        }
        const prep = prepareMission(raw, createWorld, curated);
        if (prep.ok && prep.activity) {
          source = 'ai';
          return { ok: true, source, message: 'Misión generada y validada (esquema + ensayo en seco).', def: prep.activity, spec: prep.spec };
        }
        errors = prep.issues.map((i) => `${i.path}: ${i.message}`);
      }
    }
    if (local.spec) {
      const prep = prepareMission(local.spec, createWorld, curated);
      if (prep.ok && prep.activity) return { ok: true, source: 'local', message: 'Misión compuesta con plantillas locales y validada.', def: prep.activity, spec: prep.spec, existing: local.existing };
      return { ok: false, source: 'local', message: 'La plantilla no pasó la validación.', issues: prep.issues.map((i) => i.message) };
    }
    if (local.existing.length) return { ok: false, source, message: 'Ya existen actividades para esa habilidad:', existing: local.existing };
    return {
      ok: false,
      source,
      message: local.unsupported?.reason ?? 'No se pudo generar.',
      issues: [...(local.unsupported?.missing.length ? [`Elementos que no existen en VITA: ${local.unsupported.missing.join(', ')}`] : []), `Alternativas: ${local.unsupported?.alternatives.join(', ')}`],
    };
  }

  enableGenerated(spec: MissionSpec, def: ActivityDef): void {
    if (!this.generated.some((g) => g.def.id === def.id)) this.generated.push({ spec, def });
    this.profile.data.generated = this.generated.map((g) => g.spec);
    this.save(true);
  }

  // ───────────────────────── guardado ─────────────────────────

  buildSave(): SaveData {
    return {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      world: this.world.snapshot(),
      activity: this.runtime && (this.runtime.status === 'active' || this.runtime.status === 'halted') ? this.runtime.snapshot() : null,
      generated: this.generated.map((g) => g.spec),
      profile: this.profile.data,
      player: { scene: this.area?.id ?? 'ciudad', p: [this.player.pos.x, this.player.pos.y, this.player.pos.z], yaw: this.player.yaw },
      hour: this.hour,
    };
  }

  save(silent = false): void {
    if (!this.world || !this.area) return;
    const data = this.buildSave();
    writeSave(localStore, data);
    void this.ai.saveRemote('default', data);
    if (!silent) this.ui.toast('Progreso guardado.', 'success');
  }

  applySave(data: SaveData): void {
    this.runtime?.dispose();
    this.runtime = null;
    this.newWorld();
    this.world.restore(data.world);
    this.profile = new Profile(data.profile);
    this.generated = [];
    for (const spec of data.generated) {
      const prep = prepareMission(spec, createWorld, ACTIVITIES);
      if (prep.ok && prep.activity) this.generated.push({ spec, def: prep.activity });
    }
    this.hour = data.hour;
    this.enterScene(this.availableScenes.has(data.player.scene) ? data.player.scene : 'ciudad', data.player.p, data.player.yaw, true);
    if (data.activity) {
      const def = activityById(data.activity.activity, this.generated.map((g) => g.def));
      if (def) {
        this.runtime = ActivityRuntime.restore(def, this.world, data.activity);
        this.runtime.onChange = () => this.onRuntimeChange();
        this.ui.activityStarted(def, this.runtime.mode, true);
      }
    }
    this.ui.refreshHud();
  }

  deleteSave(): void {
    localStore.remove(SAVE_KEY);
  }

  // ───────────────────────── ajustes ─────────────────────────

  private loadSettings(): void {
    const txt = localStore.get(SETTINGS_KEY);
    if (!txt) return;
    try {
      const s = JSON.parse(txt);
      this.settings = { ...structuredClone(DEFAULT_SETTINGS), ...s, bindings: { ...DEFAULT_BINDINGS, ...(s.bindings ?? {}) } };
    } catch {
      /* ajustes corruptos: usar predeterminados */
    }
  }

  applySettings(): void {
    const s = this.settings;
    localStore.set(SETTINGS_KEY, JSON.stringify(s));
    this.input.bindings = { ...s.bindings };
    this.input.sensitivity = s.sensitivity;
    this.input.invertY = s.invertY;
    this.rig.reduceMotion = s.reduceMotion;
    this.audio.setVolume(s.volume, s.ambience);
    this.ai.enabled = s.useAI;
    const q = s.quality;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.bloom.enabled = q !== 'low';
    if (this.gtao) this.gtao.enabled = q !== 'low' && this.area?.id === 'taller';
    // Calidad baja: sin luces de área (son las más costosas); el HDRI y la luz principal bastan.
    for (const it of this.interiors.values()) it.scene.traverse((o) => {
      if ((o as THREE.RectAreaLight).isRectAreaLight) o.visible = q !== 'low';
    });
    if (this.env) this.env.sun.shadow.mapSize.set(q === 'high' ? 4096 : 2048, q === 'high' ? 4096 : 2048);
    document.documentElement.style.setProperty('--text-scale', String(s.textScale));
    document.body.classList.toggle('high-contrast', s.highContrast);
    document.body.classList.toggle('reduce-motion', s.reduceMotion);
    this.resize();
  }

  /** Espera a que terminen de cargar los modelos y texturas (pruebas y capturas). */
  assetsReady(): Promise<void> {
    return assetsIdle();
  }

  /** Información de depuración y para pruebas automatizadas. */
  debugInfo() {
    const info = this.renderer.info;
    return {
      fps: Math.round(this.fps),
      calls: info.render.calls,
      triangles: info.render.triangles,
      scene: this.area?.id,
      pos: this.player.pos.toArray().map((x) => Math.round(x * 100) / 100),
      target: this.interaction?.target?.inst.id ?? null,
      candidates: this.interaction?.candidates.map((c) => c.inst.id) ?? [],
      held: this.world?.equipped,
      inventory: this.world?.inventory,
      activity: this.runtime ? { id: this.runtime.def.id, status: this.runtime.status, progress: this.runtime.progress() } : null,
      hour: Math.round(this.hour * 10) / 10,
      ai: this.ai.available,
      landmarks: LANDMARKS.length,
    };
  }
}

function nextFrame(): Promise<void> {
  return new Promise((r) => requestAnimationFrame(() => r()));
}
