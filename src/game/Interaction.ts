import * as THREE from 'three';
import type { AvailableAction, Instance } from '../core/sim/types';
import type { World } from '../core/sim/World';
import type { Player } from './player/Player';
import type { ViewManager } from './views/ViewManager';

export interface Candidate {
  inst: Instance;
  point: THREE.Vector3;
  dist: number;
  score: number;
  actions: AvailableAction[];
}

/**
 * Detecta objetos interactivos cercanos y elige el objetivo según la dirección de la
 * cámara y la distancia. El usuario puede recorrer los candidatos con Tab o, en vista
 * cercana, apuntar con el ratón.
 */
export class Interaction {
  candidates: Candidate[] = [];
  target: Candidate | null = null;
  private cycle = 0;
  private lastIds = '';
  hoverId: string | null = null;
  readonly marker: THREE.Group;
  readonly guideMarkers = new THREE.Group();
  private ring: THREE.Mesh;
  private time = 0;
  focusIds = new Set<string>();

  constructor(
    readonly world: World,
    readonly views: ViewManager,
    readonly player: Player,
    readonly camera: THREE.Camera,
  ) {
    this.marker = new THREE.Group();
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: '#ffd166', depthTest: false, transparent: true }));
    diamond.renderOrder = 999;
    this.marker.add(diamond);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.13, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    this.ring.renderOrder = 999;
    this.marker.add(this.ring);
    this.marker.visible = false;
  }

  /** Recalcula candidatos. `mouse` en NDC si la vista cercana está activa. */
  update(dt: number, mouse: THREE.Vector2 | null, closeUp: boolean): void {
    this.time += dt;
    const w = this.world;
    const camPos = this.camera.getWorldPosition(new THREE.Vector3());
    const camDir = this.camera.getWorldDirection(new THREE.Vector3());
    const chest = this.player.pos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const list: Candidate[] = [];
    for (const inst of w.instances.values()) {
      if (inst.loc.t === 'inv' || inst.loc.t === 'gone' || inst.id === 'player') continue;
      if (!this.views.inScene(inst) || !this.views.isVisible(inst)) continue;
      const v = this.views.views.get(inst.id);
      if (!v) continue;
      const point = v.focusPoint(new THREE.Vector3());
      const reach = (w.archOf(inst).reach ?? 1.9) + (closeUp ? 1.2 : 0);
      const flat = Math.hypot(point.x - chest.x, point.z - chest.z);
      const dist = Math.hypot(flat, Math.max(0, Math.abs(point.y - chest.y) - 0.9));
      if (dist > reach) continue;
      const actions = w.actionsFor(inst.id);
      if (actions.length === 0) continue;
      const toP = point.clone().sub(camPos).normalize();
      const ang = Math.acos(THREE.MathUtils.clamp(toP.dot(camDir), -1, 1));
      // Preferir lo que está al frente del jugador también (tercera persona).
      const fwd = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
      const toFlat = new THREE.Vector3(point.x - chest.x, 0, point.z - chest.z).normalize();
      const facing = 1 - fwd.dot(toFlat);
      const score = ang * 1.4 + dist * 0.35 + facing * 0.5 + (this.focusIds.has(inst.id) ? -0.25 : 0);
      list.push({ inst, point, dist, score, actions });
    }
    list.sort((a, b) => a.score - b.score);
    this.candidates = list;

    const ids = list.map((c) => c.inst.id).join(',');
    if (ids !== this.lastIds) {
      this.lastIds = ids;
      // Mantener el objetivo elegido con Tab si sigue disponible.
      if (this.target && !list.some((c) => c.inst.id === this.target!.inst.id)) this.cycle = 0;
    }

    let tgt: Candidate | null = null;
    if (closeUp && mouse) {
      tgt = this.pickWithMouse(mouse, list);
    }
    if (!tgt) {
      if (this.cycle > 0 && list.length) tgt = list[this.cycle % list.length];
      else tgt = list[0] ?? null;
    }
    this.target = tgt;
    this.hoverId = tgt?.inst.id ?? null;

    // Indicador visual del objetivo.
    if (tgt) {
      this.marker.visible = true;
      if (this.marker.parent !== this.views.scene) this.views.scene?.add(this.marker);
      const bob = Math.sin(this.time * 4) * 0.03;
      this.marker.position.copy(tgt.point).add(new THREE.Vector3(0, 0.22 + bob, 0));
      this.marker.children[0].rotation.y += dt * 2;
      this.ring.lookAt(camPos);
      const s = THREE.MathUtils.clamp(tgt.point.distanceTo(camPos) * 0.18, 0.25, 1.4);
      this.marker.scale.setScalar(s);
    } else this.marker.visible = false;
  }

  private pickWithMouse(mouse: THREE.Vector2, list: Candidate[]): Candidate | null {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(mouse, this.camera);
    let best: Candidate | null = null;
    let bestD = Infinity;
    for (const c of list) {
      const v = this.views.views.get(c.inst.id);
      if (!v) continue;
      const hits = rc.intersectObject(v.obj, true);
      if (hits.length && hits[0].distance < bestD) {
        bestD = hits[0].distance;
        best = c;
      }
    }
    // Si no se apunta a ninguna malla, usar el más cercano al rayo.
    if (!best) {
      let bestA = 0.06;
      for (const c of list) {
        const d = rc.ray.distanceToPoint(c.point);
        if (d < bestA) {
          bestA = d;
          best = c;
        }
      }
    }
    return best;
  }

  next(): void {
    this.cycle++;
  }

  resetCycle(): void {
    this.cycle = 0;
  }
}
