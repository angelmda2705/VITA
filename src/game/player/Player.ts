import * as THREE from 'three';
import type { Input } from '../Input';
import { Character, LOOKS } from '../models/character';
import type { CollisionWorld } from '../world/Collision';

/** Controlador del personaje: movimiento relativo a la cámara, colisiones, salto y animación. */
export class Player {
  readonly char = new Character(LOOKS.player);
  readonly root = this.char.root;
  readonly vel = new THREE.Vector3();
  yaw = Math.PI;
  private vy = 0;
  grounded = true;
  readonly radius = 0.34;
  /** Bloqueo durante animaciones de acción. */
  busy = 0;
  walkSpeed = 2.4;
  runSpeed = 5.4;
  stepTimer = 0;
  onStep: (() => void) | null = null;

  constructor() {
    this.root.name = 'player';
  }

  get pos(): THREE.Vector3 {
    return this.root.position;
  }

  place(x: number, y: number, z: number, yaw: number): void {
    this.root.position.set(x, y, z);
    this.yaw = yaw;
    this.root.rotation.y = yaw;
    this.vel.set(0, 0, 0);
    this.vy = 0;
  }

  update(dt: number, input: Input, camYaw: number, col: CollisionWorld, firstPerson: boolean): void {
    const mv = this.busy > 0 ? { x: 0, y: 0 } : input.moveVector();
    const run = input.is('run') || input.touchRun;
    const speed = run ? this.runSpeed : this.walkSpeed;
    // Dirección relativa a la cámara: adelante = hacia donde mira la cámara.
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    const target = new THREE.Vector3(fx * mv.y + rx * mv.x, 0, fz * mv.y + rz * mv.x).multiplyScalar(speed);
    const accel = this.grounded ? 14 : 4;
    this.vel.x = THREE.MathUtils.damp(this.vel.x, target.x, accel, dt);
    this.vel.z = THREE.MathUtils.damp(this.vel.z, target.z, accel, dt);
    const p = this.pos;
    p.x += this.vel.x * dt;
    p.z += this.vel.z * dt;

    // Salto y gravedad.
    if (this.grounded && input.hit('jump') && this.busy <= 0) {
      this.vy = 4.6;
      this.grounded = false;
    }
    this.vy -= 13 * dt;
    p.y += this.vy * dt;
    col.resolve(p, this.radius);
    const g = col.ground(p.x, p.z);
    if (p.y <= g) {
      p.y = g;
      this.vy = 0;
      this.grounded = true;
    }

    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.3) {
      const want = Math.atan2(this.vel.x, this.vel.z);
      const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += d * Math.min(1, dt * 12);
    }
    if (firstPerson) this.yaw = camYaw + Math.PI;
    this.root.rotation.y = this.yaw;
    this.char.speed = hs;
    if (this.busy > 0) this.busy -= dt;
    else this.char.setPose(hs > 0.2 ? (hs > 3.2 ? 'run' : 'walk') : 'idle');
    this.char.update(dt);
    if (hs > 0.5 && this.grounded) {
      this.stepTimer -= dt * hs;
      if (this.stepTimer <= 0) {
        this.stepTimer = 1.5;
        this.onStep?.();
      }
    }
  }

  /** Reproduce una animación de acción durante `t` segundos. */
  act(pose: Parameters<Character['setPose']>[0], t: number): void {
    this.char.setPose(pose);
    this.busy = t;
    this.vel.set(0, 0, 0);
  }

  faceTowards(x: number, z: number): void {
    this.yaw = Math.atan2(x - this.pos.x, z - this.pos.z);
    this.root.rotation.y = this.yaw;
  }
}
