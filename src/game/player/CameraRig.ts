import * as THREE from 'three';
import type { Input } from '../Input';
import type { CollisionWorld } from '../world/Collision';

export type CamMode = 'third' | 'first' | 'focus';

/**
 * Cámara de juego moderna: órbita en tercera persona con prevención de atravesar
 * paredes, primera persona opcional y encuadre cercano para tareas delicadas.
 */
export class CameraRig {
  yaw = Math.PI;
  pitch = 0.32;
  dist = 5.2;
  mode: CamMode = 'third';
  private focusPos = new THREE.Vector3();
  private focusLook = new THREE.Vector3();
  private curPos = new THREE.Vector3();
  private curLook = new THREE.Vector3();
  private initialized = false;
  minDist = 1.6;
  maxDist = 9;
  shake = 0;
  reduceMotion = false;

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  setFocus(pos: THREE.Vector3, look: THREE.Vector3): void {
    this.focusPos.copy(pos);
    this.focusLook.copy(look);
    this.mode = 'focus';
  }

  exitFocus(): void {
    if (this.mode === 'focus') this.mode = 'third';
  }

  snap(): void {
    this.initialized = false;
  }

  update(dt: number, input: Input, target: THREE.Vector3, col: CollisionWorld, headHeight: number): void {
    const sens = 0.0028 * input.sensitivity;
    if (this.mode !== 'focus') {
      this.yaw -= input.mouseDX * sens + input.touchLook.x * dt * 2.4;
      this.pitch += (input.invertY ? -1 : 1) * (input.mouseDY * sens + input.touchLook.y * dt * 1.6);
      this.pitch = THREE.MathUtils.clamp(this.pitch, this.mode === 'first' ? -1.2 : -0.35, this.mode === 'first' ? 1.2 : 1.15);
      if (input.wheel) this.dist = THREE.MathUtils.clamp(this.dist + input.wheel * 0.6, this.minDist, this.maxDist);
    }

    let desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    if (this.mode === 'focus') {
      desiredPos.copy(this.focusPos);
      desiredLook.copy(this.focusLook);
    } else if (this.mode === 'first') {
      desiredPos.set(target.x, target.y + headHeight, target.z);
      const dir = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
      desiredLook.copy(desiredPos).add(dir);
    } else {
      const pivot = new THREE.Vector3(target.x, target.y + headHeight * 0.92, target.z);
      const back = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      // Hombro ligeramente desplazado para no tapar el centro de la pantalla.
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      pivot.addScaledVector(right, 0.35);
      const free = col.raycast(pivot, back, this.dist + 0.3) - 0.3;
      const d = Math.max(0.6, Math.min(this.dist, free));
      desiredPos = pivot.clone().addScaledVector(back, d);
      const g = col.ground(desiredPos.x, desiredPos.z) + 0.25;
      if (desiredPos.y < g) desiredPos.y = g;
      const cb = col.camBounds;
      if (cb) {
        desiredPos.x = THREE.MathUtils.clamp(desiredPos.x, cb.minX, cb.maxX);
        desiredPos.z = THREE.MathUtils.clamp(desiredPos.z, cb.minZ, cb.maxZ);
        desiredPos.y = Math.min(desiredPos.y, cb.maxY);
      }
      desiredLook.copy(pivot).addScaledVector(back, -2);
    }
    if (!this.initialized) {
      this.curPos.copy(desiredPos);
      this.curLook.copy(desiredLook);
      this.initialized = true;
    }
    const k = this.mode === 'first' ? 40 : this.mode === 'focus' ? 6 : 14;
    this.curPos.x = THREE.MathUtils.damp(this.curPos.x, desiredPos.x, k, dt);
    this.curPos.y = THREE.MathUtils.damp(this.curPos.y, desiredPos.y, k, dt);
    this.curPos.z = THREE.MathUtils.damp(this.curPos.z, desiredPos.z, k, dt);
    this.curLook.x = THREE.MathUtils.damp(this.curLook.x, desiredLook.x, k * 1.4, dt);
    this.curLook.y = THREE.MathUtils.damp(this.curLook.y, desiredLook.y, k * 1.4, dt);
    this.curLook.z = THREE.MathUtils.damp(this.curLook.z, desiredLook.z, k * 1.4, dt);
    this.camera.position.copy(this.curPos);
    if (this.shake > 0 && !this.reduceMotion) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 0.6);
    }
    this.camera.lookAt(this.curLook);
  }
}
