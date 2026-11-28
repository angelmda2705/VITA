import * as THREE from 'three';
import { rng } from '../../core/world/cityLayout';
import { Character, randomLook } from '../models/character';
import { buildCar, buildVan, type CarParts } from '../models/vehicles';
import type { CollisionWorld } from './Collision';

type P = [number, number];

/** Rutas peatonales sobre banquetas (ida y vuelta). */
const WALKS: P[][] = [
  [
    [-55, -7.5],
    [98, -7.5],
  ],
  [
    [-55, 7.6],
    [98, 7.6],
  ],
  [
    [-11.6, -42],
    [-11.6, 38],
  ],
  [
    [-0.4, -42],
    [-0.4, 38],
  ],
  [
    [-56, -42.4],
    [44, -42.4],
  ],
  [
    [-56, -53.6],
    [44, -53.6],
  ],
  [
    [98.4, -56],
    [98.4, 40],
  ],
  [
    [112, -95],
    [112, 30],
  ],
  [
    [-56, 38.5],
    [44, 38.5],
  ],
];

/** Circuitos de tráfico (sentido de circulación por la derecha). */
const LOOPS: P[][] = [
  [
    [-60, 3],
    [46, 3],
    [46, 42],
    [-60, 42],
  ],
  [
    [-64, -3],
    [-64, 46],
    [50, 46],
    [50, -3],
  ],
  [
    [-60, -46],
    [46, -46],
    [46, -3],
    [-60, -3],
  ].reverse() as P[],
  [
    [50, 3],
    [102, 3],
    [102, -3],
    [50, -3],
  ],
];

interface Ped {
  char: Character;
  path: P[];
  seg: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  pause: number;
  homebody: boolean;
}

interface Car {
  parts: CarParts | null;
  root: THREE.Group;
  wheels: THREE.Object3D[];
  loop: P[];
  dist: number;
  speed: number;
  maxSpeed: number;
  len: number;
}

function loopLength(l: P[]): number {
  let s = 0;
  for (let i = 0; i < l.length; i++) {
    const a = l[i];
    const b = l[(i + 1) % l.length];
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return s;
}

function pointAt(l: P[], d: number): { x: number; z: number; yaw: number } {
  const L = loopLength(l);
  d = ((d % L) + L) % L;
  for (let i = 0; i < l.length; i++) {
    const a = l[i];
    const b = l[(i + 1) % l.length];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= seg) {
      const t = d / seg;
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    d -= seg;
  }
  return { x: l[0][0], z: l[0][1], yaw: 0 };
}

/** Población y tráfico limitados y optimizados que dan vida a la ciudad. */
export class Life {
  readonly group = new THREE.Group();
  private peds: Ped[] = [];
  private cars: Car[] = [];
  private r = rng(42);
  private greetCooldown = 0;
  onGreet: ((name: string) => void) | null = null;

  constructor() {
    const r = this.r;
    for (let i = 0; i < 20; i++) {
      const path = WALKS[i % WALKS.length];
      const char = new Character(randomLook(r));
      this.group.add(char.root);
      this.peds.push({ char, path, seg: 0, t: r(), dir: r() > 0.5 ? 1 : -1, speed: 1.0 + r() * 0.5, pause: 0, homebody: i % 3 === 0 });
    }
    const colors = ['#ef476f', '#118ab2', '#ffd166', '#06d6a0', '#f78c6b', '#ffffff', '#8338ec', '#2b2d42'];
    for (let i = 0; i < 9; i++) {
      const loop = LOOPS[i % LOOPS.length];
      const len = loopLength(loop);
      let root: THREE.Group;
      let wheels: THREE.Object3D[] = [];
      let parts: CarParts | null = null;
      if (i === 4) {
        root = buildVan('#f1faee');
        wheels = root.children.filter((c) => c.type === 'Group');
      } else {
        parts = buildCar(colors[i % colors.length], { taxi: i % 3 === 1 });
        root = parts.root;
        wheels = Object.values(parts.wheels);
      }
      this.group.add(root);
      this.cars.push({ parts, root, wheels, loop, dist: (i / 9) * len * 2.3 + r() * 20, speed: 0, maxSpeed: 7 + r() * 3, len });
    }
  }

  update(dt: number, hour: number, player: THREE.Vector3, col: CollisionWorld, visible: boolean): void {
    this.group.visible = visible;
    if (!visible) return;
    const night = hour < 6.5 || hour > 21;
    col.dynamic.length = 0;
    this.greetCooldown -= dt;

    for (const p of this.peds) {
      const away = night && p.homebody;
      p.char.root.visible = !away;
      if (away) continue;
      const [a, b] = p.path;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const pos = p.char.root.position;
      const dPlayer = Math.hypot(pos.x - player.x, pos.z - player.z);
      if (p.pause > 0) {
        p.pause -= dt;
        p.char.speed = 0;
        p.char.setPose(dPlayer < 3 ? 'wave' : 'idle');
      } else if (dPlayer < 1.6) {
        p.pause = 2.5;
        if (this.greetCooldown <= 0) {
          this.greetCooldown = 6;
          this.onGreet?.(['¡Buenas!', '¡Qué onda!', '¡Buen día!', '¡Ánimo con tu aprendizaje!', '¿Ya fuiste al taller?'][Math.floor(this.r() * 5)]);
        }
      } else {
        p.t += (p.dir * p.speed * dt) / len;
        if (p.t > 1 || p.t < 0) {
          p.t = THREE.MathUtils.clamp(p.t, 0, 1);
          p.dir = (p.dir * -1) as 1 | -1;
          p.pause = 1 + this.r() * 3;
        } else if (this.r() < dt * 0.02) p.pause = 2 + this.r() * 3;
        p.char.speed = p.speed;
        p.char.setPose('walk');
      }
      const x = a[0] + (b[0] - a[0]) * p.t;
      const z = a[1] + (b[1] - a[1]) * p.t;
      // Ligero desplazamiento lateral según el sentido para que no choquen.
      const nx = -(b[1] - a[1]) / len;
      const nz = (b[0] - a[0]) / len;
      pos.set(x + nx * 0.6 * p.dir, 0.13, z + nz * 0.6 * p.dir);
      const yaw = Math.atan2((b[0] - a[0]) * p.dir, (b[1] - a[1]) * p.dir);
      p.char.root.rotation.y = p.pause > 0 && dPlayer < 3 ? Math.atan2(player.x - pos.x, player.z - pos.z) : yaw;
      // Solo animar a los cercanos (optimización).
      const d2 = (pos.x - player.x) ** 2 + (pos.z - player.z) ** 2;
      p.char.root.visible = d2 < 90 * 90;
      if (d2 < 60 * 60) p.char.update(dt);
      p.char.root.traverse((o) => (o.castShadow = d2 < 30 * 30));
      col.dynamic.push({ k: 'circle', x: pos.x, z: pos.z, r: 0.3, minY: 0, maxY: 2 });
    }

    for (const c of this.cars) {
      const here = pointAt(c.loop, c.dist);
      // ¿Obstáculo adelante? (jugador u otro auto)
      const ahead = pointAt(c.loop, c.dist + 6);
      let blocked = Math.hypot(ahead.x - player.x, ahead.z - player.z) < 3.2 || Math.hypot(here.x - player.x, here.z - player.z) < 2.8;
      for (const o of this.cars) {
        if (o === c || o.loop !== c.loop) continue;
        const gap = (((o.dist - c.dist) % c.len) + c.len) % c.len;
        if (gap > 0 && gap < 9) blocked = true;
      }
      // Frenar en curvas.
      const curve = Math.abs(Math.atan2(Math.sin(ahead.yaw - here.yaw), Math.cos(ahead.yaw - here.yaw)));
      const target = blocked ? 0 : c.maxSpeed * (curve > 0.3 ? 0.45 : 1);
      c.speed = THREE.MathUtils.damp(c.speed, target, blocked ? 5 : 1.2, dt);
      c.dist += c.speed * dt;
      const p = pointAt(c.loop, c.dist);
      const look = pointAt(c.loop, c.dist + 2.5);
      c.root.position.set(p.x, 0, p.z);
      // Apunta hacia adelante del recorrido (el modelo mira hacia −Z).
      c.root.rotation.y = Math.atan2(look.x - p.x, look.z - p.z) + Math.PI;
      for (const w of c.wheels) w.children[0] && (w.rotation.x -= (c.speed * dt) / 0.31);
      const fx = Math.sin(c.root.rotation.y + Math.PI);
      const fz = Math.cos(c.root.rotation.y + Math.PI);
      col.dynamic.push({ k: 'circle', x: p.x + fx * 1.1, z: p.z + fz * 1.1, r: 0.95, minY: 0, maxY: 1.6 });
      col.dynamic.push({ k: 'circle', x: p.x - fx * 1.1, z: p.z - fz * 1.1, r: 0.95, minY: 0, maxY: 1.6 });
      c.root.visible = Math.hypot(p.x - player.x, p.z - player.z) < 130;
    }
  }
}
