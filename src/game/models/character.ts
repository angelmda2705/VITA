import * as THREE from 'three';
import { eyeTex } from '../art/textures';
import { capsule, mesh, rbox, sphere, torus } from '../art/geo';
import { mat } from '../art/materials';
import { bakeTree } from '../art/bake';

export interface Look {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'bun' | 'cap' | 'bald' | 'curly';
  top: string;
  bottom: string;
  shoes: string;
  accent?: string;
  outfit?: 'casual' | 'coverall' | 'chef' | 'doctor' | 'suit' | 'vest';
  height?: number;
  build?: number;
  iris?: string;
  glasses?: boolean;
  beard?: boolean;
}

export type Pose = 'idle' | 'walk' | 'run' | 'talk' | 'point' | 'pickup' | 'use' | 'crank' | 'stir' | 'cut' | 'wash' | 'wave' | 'inspect' | 'push' | 'place' | 'cheer' | 'sit';

interface Limb {
  upper: THREE.Group;
  lower: THREE.Group;
  end: THREE.Group;
}

/**
 * Personaje estilizado con jerarquía de articulaciones y animación procedural.
 * Las animaciones son ligeramente exageradas para que se lean a distancia.
 */
export class Character {
  readonly root = new THREE.Group();
  readonly hips = new THREE.Group();
  readonly chest = new THREE.Group();
  readonly head = new THREE.Group();
  readonly armL: Limb;
  readonly armR: Limb;
  readonly legL: Limb;
  readonly legR: Limb;
  readonly handR: THREE.Group;
  private mouth: THREE.Mesh;
  private brows: THREE.Mesh[] = [];
  private eyes: THREE.Mesh[] = [];
  private t = Math.random() * 10;
  private blink = 2;
  pose: Pose = 'idle';
  private poseT = 0;
  speed = 0;
  /** Peso de mezcla de la pose de acción (0..1) para transiciones suaves. */
  private actionW = 0;
  talking = false;
  readonly heightM: number;

  constructor(readonly look: Look) {
    const H = look.height ?? 1;
    const B = look.build ?? 1;
    this.heightM = 1.72 * H;
    const skin = mat(look.skin, { rough: 0.6 });
    const top = mat(look.top, { rough: 0.8 });
    const bottom = mat(look.bottom, { rough: 0.85 });
    const shoes = mat(look.shoes, { rough: 0.5 });
    const hair = mat(look.hair, { rough: 0.55 });
    const accent = mat(look.accent ?? '#ffffff', { rough: 0.7 });

    this.root.add(this.hips);
    this.hips.position.y = 0.92 * H;

    // Torso (capsula aplanada) y cadera.
    const pelvis = mesh(rbox(0.36 * B, 0.2, 0.22, 0.08), bottom, 0, -0.02, 0);
    this.hips.add(pelvis);
    this.hips.add(this.chest);
    this.chest.position.y = 0.08;
    const torso = mesh(capsule(0.19 * B, 0.3, 4, 10), top, 0, 0.28, 0);
    torso.scale.set(1, 1, 0.72);
    this.chest.add(torso);
    if (look.outfit === 'chef' || look.outfit === 'doctor') {
      const apron = mesh(rbox(0.3 * B, 0.5, 0.04, 0.02), accent, 0, 0.15, 0.13);
      this.chest.add(apron);
    }
    if (look.outfit === 'vest') {
      const vest = mesh(capsule(0.2 * B, 0.24, 6, 14), accent, 0, 0.32, 0);
      vest.scale.set(1.04, 0.95, 0.76);
      this.chest.add(vest);
    }
    if (look.outfit === 'suit') {
      const tie = mesh(rbox(0.05, 0.26, 0.02, 0.01), accent, 0, 0.36, 0.14);
      this.chest.add(tie);
    }

    // Cuello y cabeza (grande, estilizada).
    const neck = mesh(capsule(0.06, 0.06), skin, 0, 0.56, 0);
    this.chest.add(neck);
    this.chest.add(this.head);
    this.head.position.y = 0.72;
    const skull = mesh(sphere(0.165, 18, 12), skin);
    skull.scale.set(1, 1.08, 1.02);
    this.head.add(skull);
    const nose = mesh(sphere(0.03, 10, 8), skin, 0, -0.01, 0.165);
    nose.scale.set(1, 0.9, 1.1);
    this.head.add(nose);
    const ears = [-1, 1].map((s) => mesh(sphere(0.04, 10, 8), skin, s * 0.16, 0, 0));
    ears.forEach((e) => {
      e.scale.set(0.5, 1, 0.8);
      this.head.add(e);
    });
    const eyeM = new THREE.MeshStandardMaterial({ map: eyeTex(look.iris ?? '#4a2f1d'), roughness: 0.3 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(sphere(0.042, 12, 8), eyeM);
      eye.position.set(s * 0.062, 0.03, 0.135);
      eye.rotation.y = s * 0.12;
      eye.scale.set(1, 1.15, 0.6);
      this.head.add(eye);
      this.eyes.push(eye);
      const brow = mesh(rbox(0.07, 0.016, 0.02, 0.008), hair, s * 0.063, 0.095, 0.15, false);
      brow.rotation.z = s * -0.12;
      brow.userData.noBake = true;
      this.head.add(brow);
      this.brows.push(brow);
    }
    this.mouth = mesh(torus(0.035, 0.009, 6, 16, Math.PI), mat('#7a2f2f', { rough: 0.5 }), 0, -0.07, 0.145, false);
    this.mouth.rotation.z = Math.PI;
    this.mouth.userData.noBake = true;
    this.head.add(this.mouth);
    if (look.beard) {
      const beard = mesh(sphere(0.13, 16, 10), hair, 0, -0.09, 0.05);
      beard.scale.set(1.05, 0.6, 0.9);
      this.head.add(beard);
    }
    if (look.glasses) {
      const gm = mat('#1d1d1d', { rough: 0.3 });
      for (const s of [-1, 1]) {
        const ring = mesh(torus(0.045, 0.007, 6, 18), gm, s * 0.062, 0.03, 0.16, false);
        this.head.add(ring);
      }
      this.head.add(mesh(rbox(0.05, 0.008, 0.008, 0.003), gm, 0, 0.035, 0.165, false));
    }
    this.addHair(look, hair, accent);

    // Brazos.
    const mkArm = (s: number): Limb => {
      const upper = new THREE.Group();
      upper.position.set(s * 0.25 * B, 0.46, 0);
      this.chest.add(upper);
      upper.add(mesh(sphere(0.075, 8, 6), top, 0, 0, 0));
      upper.add(mesh(capsule(0.06, 0.2), top, 0, -0.15, 0));
      const lower = new THREE.Group();
      lower.position.y = -0.3;
      upper.add(lower);
      lower.add(mesh(capsule(0.052, 0.19), look.outfit === 'chef' || look.outfit === 'coverall' || look.outfit === 'suit' || look.outfit === 'doctor' ? top : skin, 0, -0.13, 0));
      const end = new THREE.Group();
      end.position.y = -0.28;
      lower.add(end);
      const hand = mesh(sphere(0.07, 8, 6), skin, 0, -0.03, 0);
      hand.scale.set(0.9, 1.1, 0.75);
      end.add(hand);
      const thumb = mesh(capsule(0.022, 0.04), skin, s * -0.05, -0.01, 0.03);
      thumb.rotation.z = s * 0.6;
      end.add(thumb);
      return { upper, lower, end };
    };
    this.armL = mkArm(-1);
    this.armR = mkArm(1);
    this.handR = new THREE.Group();
    this.handR.position.set(0, -0.06, 0.04);
    this.armR.end.add(this.handR);

    // Piernas.
    const mkLeg = (s: number): Limb => {
      const upper = new THREE.Group();
      upper.position.set(s * 0.1 * B, -0.06, 0);
      this.hips.add(upper);
      upper.add(mesh(capsule(0.085 * B, 0.28), bottom, 0, -0.2, 0));
      const lower = new THREE.Group();
      lower.position.y = -0.42 * H;
      upper.add(lower);
      lower.add(mesh(capsule(0.07, 0.26), bottom, 0, -0.18, 0));
      const end = new THREE.Group();
      end.position.y = -0.4 * H;
      lower.add(end);
      end.add(mesh(rbox(0.13, 0.1, 0.26, 0.045), shoes, 0, -0.03, 0.04));
      return { upper, lower, end };
    };
    this.legL = mkLeg(-1);
    this.legR = mkLeg(1);

    // Fusiona las piezas de cada articulación: ~12 llamadas de dibujo por personaje.
    bakeTree(this.root);
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
  }

  private addHair(look: Look, hair: THREE.Material, accent: THREE.Material): void {
    const h = this.head;
    const cap = mesh(sphere(0.175, 16, 10), hair, 0, 0.035, -0.012);
    switch (look.hairStyle) {
      case 'bald':
        break;
      case 'cap': {
        const c = mesh(sphere(0.178, 16, 10), accent, 0, 0.05, -0.005);
        c.scale.set(1, 0.8, 1);
        h.add(c);
        const brim = mesh(rbox(0.22, 0.02, 0.16, 0.01), accent, 0, 0.07, 0.17);
        h.add(brim);
        break;
      }
      case 'long': {
        cap.scale.set(1.05, 1.0, 1.05);
        h.add(cap);
        const back = mesh(capsule(0.14, 0.18), hair, 0, -0.12, -0.08);
        back.scale.set(1.15, 1, 0.6);
        h.add(back);
        break;
      }
      case 'bun': {
        h.add(cap);
        h.add(mesh(sphere(0.08, 14, 10), hair, 0, 0.16, -0.12));
        break;
      }
      case 'curly': {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const p = mesh(sphere(0.07, 10, 8), hair, Math.cos(a) * 0.13, 0.1 + Math.sin(i * 1.7) * 0.03, Math.sin(a) * 0.12 - 0.02);
          h.add(p);
        }
        h.add(mesh(sphere(0.15, 14, 10), hair, 0, 0.12, -0.02));
        break;
      }
      default: {
        cap.scale.set(1.02, 0.85, 1.02);
        h.add(cap);
        const fringe = mesh(rbox(0.22, 0.05, 0.08, 0.025), hair, 0, 0.13, 0.1);
        fringe.rotation.x = -0.3;
        h.add(fringe);
      }
    }
  }

  setPose(p: Pose): void {
    if (p !== this.pose) {
      this.pose = p;
      this.poseT = 0;
    }
  }

  /** Avanza la animación. `speed` en m/s. */
  update(dt: number): void {
    this.t += dt;
    this.poseT += dt;
    const t = this.t;
    const moving = this.speed > 0.2;
    const isAction = !['idle', 'walk', 'run'].includes(this.pose);
    this.actionW = THREE.MathUtils.damp(this.actionW, isAction ? 1 : 0, 10, dt);
    const run = THREE.MathUtils.clamp((this.speed - 2.5) / 2.5, 0, 1);
    const freq = moving ? 5 + this.speed * 1.4 : 0;
    const ph = t * freq;
    const swing = moving ? Math.min(1, this.speed / 2) * (0.55 + run * 0.35) : 0;

    // Base: locomoción o reposo.
    const breathe = Math.sin(t * 2.2) * 0.015;
    this.hips.position.y = 0.92 * (this.look.height ?? 1) + (moving ? Math.abs(Math.sin(ph)) * 0.05 * (1 + run) - 0.02 * run : breathe * 0.5);
    this.hips.rotation.y = moving ? Math.sin(ph) * 0.12 : 0;
    this.chest.rotation.y = moving ? -Math.sin(ph) * 0.18 : Math.sin(t * 0.7) * 0.03;
    this.chest.rotation.x = moving ? 0.08 + run * 0.18 : breathe;
    this.legL.upper.rotation.x = Math.sin(ph) * swing;
    this.legR.upper.rotation.x = -Math.sin(ph) * swing;
    this.legL.lower.rotation.x = Math.max(0, -Math.sin(ph + 0.6)) * swing * 1.3;
    this.legR.lower.rotation.x = Math.max(0, Math.sin(ph + 0.6)) * swing * 1.3;
    this.legL.end.rotation.x = 0;
    this.legR.end.rotation.x = 0;
    let aL = { x: -Math.sin(ph) * swing * 0.9, z: 0.08, ex: -0.25 - run * 0.9 };
    let aR = { x: Math.sin(ph) * swing * 0.9, z: -0.08, ex: -0.25 - run * 0.9 };
    let headX = moving ? 0 : Math.sin(t * 0.5) * 0.04;
    let headY = moving ? 0 : Math.sin(t * 0.37) * 0.15;
    let crouch = 0;

    // Pose de acción (mezclada encima).
    const w = this.actionW;
    const p = this.poseT;
    const act = { aL: { ...aL }, aR: { ...aR }, headX, headY, crouch };
    switch (this.pose) {
      case 'talk':
        act.aR = { x: -0.4 + Math.sin(t * 4) * 0.25, z: -0.3, ex: -1.0 };
        act.aL = { x: -0.2 + Math.sin(t * 3.3 + 1) * 0.15, z: 0.25, ex: -0.6 };
        act.headX = Math.sin(t * 5) * 0.06;
        break;
      case 'point':
        act.aR = { x: -1.45, z: -0.15, ex: -0.05 };
        act.headY = 0;
        break;
      case 'wave':
        act.aR = { x: -2.6, z: -0.4 + Math.sin(t * 9) * 0.35, ex: -0.4 };
        break;
      case 'cheer':
        act.aR = { x: -2.8, z: -0.3, ex: -0.2 };
        act.aL = { x: -2.8, z: 0.3, ex: -0.2 };
        act.crouch = -Math.abs(Math.sin(p * 8)) * 0.06;
        break;
      case 'pickup':
      case 'place': {
        const k = Math.sin(Math.min(1, p / 0.45) * Math.PI);
        act.crouch = k * 0.32;
        act.aR = { x: -1.1 * k - 0.2, z: -0.1, ex: -0.3 };
        act.aL = { x: -0.9 * k, z: 0.1, ex: -0.3 };
        act.headX = 0.4 * k;
        break;
      }
      case 'crank':
        act.crouch = 0.35;
        act.aR = { x: -1.2 + Math.sin(t * 9) * 0.35, z: -0.2 + Math.cos(t * 9) * 0.25, ex: -0.6 };
        act.aL = { x: -1.1 + Math.sin(t * 9 + Math.PI) * 0.3, z: 0.2, ex: -0.6 };
        act.headX = 0.35;
        break;
      case 'use':
        act.aR = { x: -1.2 + Math.sin(t * 8) * 0.2, z: -0.15, ex: -0.8 };
        act.aL = { x: -0.9, z: 0.2, ex: -0.9 };
        act.headX = 0.25;
        break;
      case 'stir':
        act.aR = { x: -1.0 + Math.sin(t * 7) * 0.12, z: -0.2 + Math.cos(t * 7) * 0.18, ex: -1.0 };
        act.aL = { x: -0.3, z: 0.15, ex: -0.4 };
        act.headX = 0.3;
        break;
      case 'cut':
        act.aR = { x: -0.9 + Math.abs(Math.sin(t * 10)) * 0.3, z: -0.1, ex: -1.2 };
        act.aL = { x: -0.8, z: 0.25, ex: -1.4 };
        act.headX = 0.35;
        break;
      case 'wash':
        act.aR = { x: -1.0 + Math.sin(t * 10) * 0.15, z: -0.15, ex: -1.2 };
        act.aL = { x: -1.0 + Math.cos(t * 10) * 0.15, z: 0.15, ex: -1.2 };
        act.headX = 0.3;
        break;
      case 'inspect':
        act.aR = { x: -0.5, z: -0.2, ex: -1.6 };
        act.aL = { x: 0.1, z: 0.1, ex: -0.3 };
        act.headX = 0.25 + Math.sin(t * 2) * 0.05;
        act.headY = Math.sin(t * 1.5) * 0.3;
        act.crouch = 0.08;
        break;
      case 'push':
        act.aR = { x: -1.4, z: -0.1, ex: -0.2 };
        act.aL = { x: -1.4, z: 0.1, ex: -0.2 };
        break;
      case 'sit':
        act.crouch = 0.45;
        break;
    }
    aL = { x: THREE.MathUtils.lerp(aL.x, act.aL.x, w), z: THREE.MathUtils.lerp(aL.z, act.aL.z, w), ex: THREE.MathUtils.lerp(aL.ex, act.aL.ex, w) };
    aR = { x: THREE.MathUtils.lerp(aR.x, act.aR.x, w), z: THREE.MathUtils.lerp(aR.z, act.aR.z, w), ex: THREE.MathUtils.lerp(aR.ex, act.aR.ex, w) };
    headX = THREE.MathUtils.lerp(headX, act.headX, w);
    headY = THREE.MathUtils.lerp(headY, act.headY, w);
    crouch = THREE.MathUtils.lerp(crouch, act.crouch, w);

    this.armL.upper.rotation.set(aL.x, 0, aL.z);
    this.armR.upper.rotation.set(aR.x, 0, aR.z);
    this.armL.lower.rotation.x = aL.ex;
    this.armR.lower.rotation.x = aR.ex;
    this.head.rotation.set(headX, headY, 0);
    if (crouch > 0.01) {
      this.hips.position.y -= crouch;
      this.legL.upper.rotation.x -= crouch * 2.2;
      this.legR.upper.rotation.x -= crouch * 2.2;
      this.legL.lower.rotation.x += crouch * 3.6;
      this.legR.lower.rotation.x += crouch * 3.6;
      this.chest.rotation.x += crouch * 0.8;
    }

    // Parpadeo y boca.
    this.blink -= dt;
    const closed = this.blink < 0.12;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    for (const e of this.eyes) e.scale.y = closed ? 0.15 : 1.15;
    const talk = this.talking || this.pose === 'talk';
    this.mouth.scale.y = talk ? 1 + Math.abs(Math.sin(t * 14)) * 1.6 : this.pose === 'cheer' ? 2.2 : 1;
    for (const b of this.brows) b.position.y = 0.095 + (this.pose === 'cheer' || talk ? 0.012 : 0);
  }
}

const rndPick = <T,>(a: T[], r: () => number) => a[Math.floor(r() * a.length)];

/** Apariencia aleatoria determinista para peatones. */
export function randomLook(r: () => number): Look {
  const skins = ['#f2c7a5', '#d9a07a', '#c68b62', '#a8704c', '#8d5a3b', '#f5d0b9'];
  const hairs = ['#2b1d14', '#4a2f1d', '#111111', '#7a4b2a', '#c9a26b', '#8a8a8a'];
  const tops = ['#ff6b6b', '#4ecdc4', '#ffd166', '#5e60ce', '#06d6a0', '#ef476f', '#118ab2', '#f78c6b', '#ffffff', '#e9c46a', '#9b5de5'];
  const bottoms = ['#264653', '#3d405b', '#6d6875', '#1d3557', '#8d6e63', '#2a9d8f', '#e0e0e0'];
  return {
    skin: rndPick(skins, r),
    hair: rndPick(hairs, r),
    hairStyle: rndPick(['short', 'long', 'bun', 'cap', 'curly', 'short', 'bald'] as Look['hairStyle'][], r),
    top: rndPick(tops, r),
    bottom: rndPick(bottoms, r),
    shoes: rndPick(['#222', '#f1f1f1', '#7a4b2a', '#e63946'], r),
    accent: rndPick(tops, r),
    height: 0.92 + r() * 0.14,
    build: 0.9 + r() * 0.25,
    glasses: r() > 0.85,
    beard: r() > 0.85,
  };
}

/** Personajes con nombre (instructores y jugador). */
export const LOOKS: Record<string, Look> = {
  player: { skin: '#d9a07a', hair: '#2b1d14', hairStyle: 'short', top: '#ff7a3d', bottom: '#264653', shoes: '#f1f1f1', accent: '#ffd166', outfit: 'vest', iris: '#3b2a1a' },
  beto: { skin: '#b97a56', hair: '#555555', hairStyle: 'cap', top: '#2a6f97', bottom: '#2a6f97', shoes: '#222', accent: '#ff7a3d', outfit: 'coverall', beard: true, build: 1.15 },
  chela: { skin: '#c68b62', hair: '#2b1d14', hairStyle: 'bun', top: '#ffffff', bottom: '#3d405b', shoes: '#222', accent: '#e76f51', outfit: 'chef', height: 0.95, build: 1.1 },
  ana: { skin: '#f2c7a5', hair: '#4a2f1d', hairStyle: 'long', top: '#2a9d8f', bottom: '#2a9d8f', shoes: '#f1f1f1', accent: '#ffffff', outfit: 'doctor', height: 0.97 },
  lalo: { skin: '#d9a07a', hair: '#111111', hairStyle: 'curly', top: '#3a86ff', bottom: '#1d3557', shoes: '#222', accent: '#ffd166', glasses: true },
  marisol: { skin: '#a8704c', hair: '#111111', hairStyle: 'bun', top: '#fb8500', bottom: '#264653', shoes: '#222', accent: '#ffd166', outfit: 'vest', height: 0.96 },
  ruben: { skin: '#f2c7a5', hair: '#7a4b2a', hairStyle: 'short', top: '#3d405b', bottom: '#3d405b', shoes: '#111', accent: '#e63946', outfit: 'suit' },
  tere: { skin: '#c68b62', hair: '#7a4b2a', hairStyle: 'long', top: '#06d6a0', bottom: '#1d3557', shoes: '#f1f1f1', accent: '#ffffff', outfit: 'vest' },
  neto: { skin: '#8d5a3b', hair: '#111111', hairStyle: 'cap', top: '#e9c46a', bottom: '#3d405b', shoes: '#7a4b2a', accent: '#2a9d8f', beard: true },
  gloria: { skin: '#e0ac69', hair: '#3b2a1a', hairStyle: 'bun', top: '#ff99c8', bottom: '#3d405b', shoes: '#7a4b2a', accent: '#ffd166', glasses: true, height: 0.95 },
  guia: { skin: '#d9a07a', hair: '#8a8a8a', hairStyle: 'short', top: '#ffffff', bottom: '#8d6e63', shoes: '#7a4b2a', accent: '#e76f51', glasses: true },
};
