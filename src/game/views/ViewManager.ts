import * as THREE from 'three';
import type { Instance } from '../../core/sim/types';
import type { World } from '../../core/sim/World';
import type { Player } from '../player/Player';
import { createView, type AttachedView } from './factories';
import type { SlotPlacement, View, ViewCtx } from './View';

/**
 * Mantiene sincronizadas las vistas 3D con las instancias de la simulación de la
 * escena activa. Las vistas nunca modifican el estado: solo lo representan.
 */
export class ViewManager {
  readonly views = new Map<string, View>();
  private extra = new Map<string, View>();
  scene: THREE.Object3D | null = null;
  sceneId = '';
  private time = 0;

  constructor(
    readonly world: World,
    readonly player: Player,
  ) {}

  view = (id: string): View | undefined => this.views.get(id) ?? this.extra.get(id);

  /** Registra anclas extra del escenario (p. ej. la charola de birlos). */
  setAnchors(anchors: Record<string, THREE.Object3D>): void {
    this.extra.clear();
    for (const [k, o] of Object.entries(anchors)) this.extra.set(k, { obj: o, focusPoint: (out) => o.getWorldPosition(out) });
  }

  ensure(inst: Instance): View {
    let v = this.views.get(inst.id);
    if (!v) {
      v = createView(this.world.archOf(inst).model, inst);
      v.obj.userData.instId = inst.id;
      v.obj.traverse((o) => (o.userData.instId = inst.id));
      this.views.set(inst.id, v);
    }
    return v;
  }

  setScene(id: string, root: THREE.Object3D): void {
    for (const v of this.views.values()) v.obj.removeFromParent();
    this.scene = root;
    this.sceneId = id;
    this.sync(0);
  }

  /** ¿La instancia pertenece (físicamente) a la escena activa? */
  inScene(inst: Instance): boolean {
    if (inst.id === 'player') return false;
    if (inst.loc.t === 'inv') return true;
    if (inst.loc.t === 'gone') return false;
    return this.world.sceneOf(inst) === this.sceneId;
  }

  private placement(inst: Instance, v: View, ctx: ViewCtx): SlotPlacement | null {
    const w = this.world;
    const a = v as AttachedView;
    if (a.attach && inst.loc.t === 'world') {
      const p = a.attach(inst, ctx);
      if (p) return p;
    }
    const l = inst.loc;
    if (l.t === 'world') return { parent: this.scene!, pos: new THREE.Vector3(...l.p), rotY: l.r ?? 0 };
    if (l.t === 'slot') {
      const sock = w.get(l.slot);
      if (!sock) return null;
      const sv = this.ensure(sock);
      return sv.placeOccupant?.(inst, v) ?? { parent: sv.obj, pos: new THREE.Vector3() };
    }
    if (l.t === 'in') {
      const box = w.get(l.box);
      if (!box) return null;
      const bv = this.ensure(box);
      const items = [...w.instances.values()].filter((i) => i.loc.t === 'in' && i.loc.box === box.id);
      const idx = items.findIndex((i) => i.id === inst.id);
      const p = bv.contentSlot?.(idx, items.length, inst) ?? { parent: bv.obj, pos: new THREE.Vector3(0, 0.1 * idx, 0) };
      const vis = bv.contentsVisible ? bv.contentsVisible(box) : true;
      return { ...p, visible: vis };
    }
    if (l.t === 'inv') {
      if (w.equipped !== inst.id || !v.hold) return { parent: this.scene!, pos: new THREE.Vector3(), visible: false };
      const bulky = w.archOf(inst).bulky;
      const h = v.hold;
      return {
        parent: bulky ? this.player.root : this.player.char.handR,
        pos: new THREE.Vector3(...h.pos),
        rot: new THREE.Euler(...h.rot),
      };
    }
    return { parent: this.scene!, pos: new THREE.Vector3(), visible: false };
  }

  sync(dt: number): void {
    if (!this.scene) return;
    this.time += dt;
    const ctx: ViewCtx = { world: this.world, dt, time: this.time, view: this.view };
    // Primero las vistas "padre" (autos, contenedores) para que existan sus anclas.
    const insts = [...this.world.instances.values()].filter((i) => this.inScene(i));
    insts.sort((a, b) => rank(a) - rank(b));
    for (const inst of insts) this.ensure(inst);
    for (const inst of insts) {
      const v = this.ensure(inst);
      const p = this.placement(inst, v, ctx);
      if (!p) {
        v.obj.visible = false;
        continue;
      }
      if (v.obj.parent !== p.parent) p.parent.add(v.obj);
      v.obj.position.copy(p.pos);
      if (p.rot) v.obj.rotation.copy(p.rot);
      else v.obj.rotation.set(0, p.rotY ?? 0, 0);
      v.obj.visible = p.visible ?? true;
      v.update?.(inst, ctx);
    }
    // Ocultar vistas de instancias que ya no están en la escena.
    for (const [id, v] of this.views) {
      const inst = this.world.get(id);
      if (!inst || !this.inScene(inst)) v.obj.removeFromParent();
    }
    this.world.dirty.clear();
  }

  /** ¿El objeto está a la vista (no dentro de un contenedor cerrado ni oculto)? */
  isVisible(inst: Instance): boolean {
    const v = this.views.get(inst.id);
    if (!v || !v.obj.parent) return false;
    let o: THREE.Object3D | null = v.obj;
    while (o) {
      if (!o.visible) return false;
      o = o.parent;
    }
    return true;
  }
}

function rank(i: Instance): number {
  if (i.loc.t === 'world') return i.arch === 'training_car' ? 0 : 1;
  if (i.loc.t === 'slot') return 3;
  if (i.loc.t === 'in') return 4;
  return 5;
}
