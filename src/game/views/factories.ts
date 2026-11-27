import * as THREE from 'three';
import type { Instance } from '../../core/sim/types';
import { box, cyl, mesh, rbox, sphere } from '../art/geo';
import { mat } from '../art/materials';
import { Character, LOOKS } from '../models/character';
import { infoPost } from '../models/propsCity';
import { signTex } from '../art/textures';
import {
  bowl,
  cabinetDoor,
  cuttingBoard,
  drawerFront,
  egg,
  fridge,
  kitchenScale,
  kitchenTimer,
  knife,
  measureSpoon,
  oilBottle,
  pan,
  plate,
  pot,
  saltShaker,
  sinkUnit,
  spatula,
  sponge,
  stoveUnit,
  trashCan,
  upperCabinet,
  vegetable,
  whisk,
  baseCabinet,
} from '../models/propsKitchen';
import { bayMarker, crossWrench, gloves, lugNut, poster, scissorJack, tireGauge, toolRack, wheelChock } from '../models/propsShop';
import { type CarParts } from '../models/vehicles';
import { buildCarPro, buildWheelPro } from '../models/carPro';
import { createExtraView } from './extraViews';
import { anchorView, focusAbove, type SlotPlacement, type View, type ViewCtx } from './View';

export interface CarView extends View {
  car: CarParts;
}
export interface StoveView extends View {
  flames: THREE.Mesh[];
}
export interface NpcView extends View {
  char: Character;
  talking: boolean;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Vistas que se colocan bajo otra vista (por ejemplo, el cubo de rueda bajo el auto). */
export interface AttachedView extends View {
  attach(inst: Instance, ctx: ViewCtx): SlotPlacement | null;
}

function carView(): CarView {
  const car = buildCarPro('#e85d04', { training: true });
  car.wheels.fl.visible = false; // la rueda delantera izquierda es un objeto de la simulación
  let blink = 0;
  return {
    obj: car.root,
    car,
    focusPoint: focusAbove(car.root, 1.55),
    labelY: 2,
    update(inst, ctx) {
      const lift = Number(inst.state.lift);
      car.body.position.y = THREE.MathUtils.damp(car.body.position.y, lift * 0.035, 6, ctx.dt);
      car.body.rotation.z = THREE.MathUtils.damp(car.body.rotation.z, -lift * 0.022, 6, ctx.dt);
      car.body.rotation.x = THREE.MathUtils.damp(car.body.rotation.x, lift * 0.012, 6, ctx.dt);
      car.hubs.fl.position.y = 0.31 + car.body.position.y * 2.2;
      blink += ctx.dt;
      const on = !!inst.state.hazards && blink % 1 < 0.5;
      for (const h of car.hazards) (h.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 3 : 0;
    },
  };
}

function trunkView(): View & AttachedView {
  const obj = new THREE.Group();
  return {
    obj,
    focusPoint: (out) => obj.getWorldPosition(out).add(V(0, 0.2, 0.3)),
    attach(inst, ctx) {
      const cv = ctx.view(inst.params.car) as CarView | undefined;
      return cv ? { parent: cv.car.body, pos: V(0, 0.955, 1.6) } : null;
    },
    update(inst, ctx) {
      const cv = ctx.view(inst.params.car) as CarView | undefined;
      if (cv) cv.car.trunkLid.rotation.x = THREE.MathUtils.damp(cv.car.trunkLid.rotation.x, inst.state.open ? -1.25 : 0, 7, ctx.dt);
    },
    contentsVisible: (inst) => !!inst.state.open,
    contentSlot(i, _n, item) {
      const wheelLike = item.tags.includes('wheel');
      const pos = wheelLike ? V(0.1, 0.1, 0.02) : V(-0.55 + i * 0.18, 0.03, -0.25);
      return { parent: obj, pos, rot: wheelLike ? new THREE.Euler(0, 0, Math.PI / 2) : new THREE.Euler(0, i, 0) };
    },
  };
}

function hubView(): AttachedView {
  const obj = new THREE.Group();
  return {
    obj,
    focusPoint: (out) => obj.getWorldPosition(out).add(V(-0.1, 0.05, 0)),
    attach(inst, ctx) {
      const cv = ctx.view(inst.params.car) as CarView | undefined;
      return cv ? { parent: cv.car.hubs.fl, pos: V(0, 0, 0) } : null;
    },
    placeOccupant: (occ) => ({ parent: obj, pos: V(0, occ.state.flat ? -0.05 : 0, 0) }),
    closeUp() {
      const p = obj.getWorldPosition(V());
      return { pos: p.clone().add(V(-1.25, 0.45, 0.25)), look: p.clone().add(V(0, 0, 0)) };
    },
  };
}

function lugView(): AttachedView {
  const nut = lugNut();
  const mark = mesh(box(0.004, 0.01, 0.004), mat('#06d6a0', { emissive: '#06d6a0', emissiveIntensity: 0.6 }), 0.014, 0.012, 0, false);
  mark.visible = false;
  nut.add(mark);
  return {
    obj: nut,
    focusPoint: (out) => nut.getWorldPosition(out),
    labelY: 0.12,
    attach(inst, ctx) {
      const st = String(inst.state.state);
      const hubV = ctx.view(inst.params.hub);
      const hub = ctx.world.get(inst.params.hub);
      const pos = Number(inst.params.pos);
      if (st === 'removed' || !hub?.state.occupant) {
        // En la charola magnética del piso.
        const tray = ctx.view('__tray_' + inst.params.hub);
        if (!tray) return null;
        return { parent: tray.obj, pos: V(-0.06 + pos * 0.03, 0.025, ((pos * 37) % 5) * 0.01 - 0.02), rot: new THREE.Euler(0, 0, Math.PI / 2) };
      }
      if (!hubV) return null;
      const a = (pos / 5) * Math.PI * 2;
      const out = st === 'loose' ? 0.128 : st === 'snug' ? 0.116 : 0.11;
      return { parent: hubV.obj, pos: V(out, Math.sin(a) * 0.06, Math.cos(a) * 0.06) };
    },
    update(inst) {
      mark.visible = inst.state.state === 'torqued';
      nut.rotation.x = inst.state.state === 'loose' ? 0.8 : 0;
    },
  };
}

function wheelView(inst: Instance): View {
  const w = buildWheelPro(!!inst.state.flat);
  const g = new THREE.Group();
  g.add(w);
  return {
    obj: g,
    focusPoint: focusAbove(g, 0.05),
    hold: { pos: [0, 0.95, 0.42], rot: [0, Math.PI / 2, 0] },
    labelY: 0.5,
  };
}

function jackView(): View {
  const j = scissorJack();
  let h = 0;
  return {
    obj: j.root,
    focusPoint: focusAbove(j.root, 0.35),
    hold: { pos: [0.05, -0.12, 0.1], rot: [0, 0, 0] },
    update(inst, ctx) {
      const inSlot = inst.loc.t === 'slot';
      const target = inSlot ? 0.25 + Number(inst.state.height) * 0.25 : 0;
      h = THREE.MathUtils.damp(h, target, 5, ctx.dt);
      j.setHeight(h);
    },
  };
}

function liftPointView(): AttachedView {
  const obj = new THREE.Group();
  const marker = mesh(new THREE.ConeGeometry(0.035, 0.05, 3), mat('#ffd166', { emissive: '#ffd166', emissiveIntensity: 0.4 }), 0, 0.03, 0, false);
  marker.rotation.x = Math.PI;
  obj.add(marker);
  return {
    obj,
    focusPoint: (out) => obj.getWorldPosition(out).add(V(0, 0.05, 0)),
    labelY: 0.25,
    attach(inst, ctx) {
      marker.visible = inst.tags.includes('liftpoint_ok');
      const cv = ctx.view(inst.params.car) as CarView | undefined;
      const car = ctx.world.get(inst.params.car);
      if (!cv || !car || inst.loc.t !== 'world' || car.loc.t !== 'world') return null;
      const p = inst.loc.p;
      const c = car.loc.p;
      return { parent: cv.car.body, pos: V(p[0] - c[0], p[1] + 0.2, p[2] - c[2]) };
    },
    placeOccupant() {
      // El gato se apoya en el piso, debajo del punto.
      const wp = obj.getWorldPosition(V());
      return { parent: obj.parent!, pos: obj.position.clone().setY(-0.02 - (obj.parent?.position.y ?? 0)), world: false, rot: new THREE.Euler(0, Math.PI / 2, 0), visible: true, _wp: wp } as SlotPlacement;
    },
  };
}

function rackView(): View {
  const r = toolRack();
  return {
    obj: r.root,
    focusPoint: focusAbove(r.root, 0),
    contentSlot: (i) => ({ parent: r.root, pos: r.anchors[i % r.anchors.length].clone(), rot: new THREE.Euler(Math.PI / 2, 0, 0) }),
  };
}

function npcView(inst: Instance): NpcView {
  const look = LOOKS[inst.params.persona ?? 'beto'] ?? LOOKS.beto;
  const char = new Character(look);
  const v: NpcView = {
    obj: char.root,
    char,
    talking: false,
    focusPoint: focusAbove(char.root, char.heightM + 0.15),
    labelY: char.heightM + 0.4,
    update(i, ctx) {
      char.setPose(i.arch === 'biz_client' ? 'sit' : v.talking ? 'talk' : 'idle');
      char.update(ctx.dt);
    },
  };
  return v;
}

function doorView(inst: Instance): View {
  const obj = new THREE.Group();
  const city = inst.loc.t === 'world' && inst.loc.scene === 'ciudad';
  const hinge = new THREE.Group();
  if (city) {
    // En la ciudad el punto de interacción está en la banqueta; la puerta, 0.6 m atrás, en la fachada.
    hinge.position.set(-0.65, 0, -0.58);
    obj.add(hinge);
    const panel = mesh(rbox(1.3, 2.35, 0.08, 0.03), mat('#6d4c41', { rough: 0.6 }), 0.65, 1.18, 0);
    hinge.add(panel);
    hinge.add(mesh(sphere(0.045, 8, 6), mat('#ffd166', { metal: 0.8, rough: 0.3 }), 1.15, 1.1, 0.07, false));
  } else {
    // Interiores: marco de salida con letrero luminoso (sin hoja que estorbe a la cámara).
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.36), new THREE.MeshStandardMaterial({ map: signTex('SALIDA', '#06d6a0', '#0b3d2e', 512, 132), emissive: '#ffffff', emissiveMap: signTex('SALIDA', '#06d6a0', '#0b3d2e', 512, 132), emissiveIntensity: 0.6 }));
    sign.position.set(0, 2.95, 0.02);
    sign.rotation.y = Math.PI;
    obj.add(sign);
    const mat0 = mat('#06d6a0', { emissive: '#06d6a0', emissiveIntensity: 0.35 });
    const mark = mesh(rbox(1.8, 0.02, 0.6, 0.01), mat0, 0, 0.01, -0.35, false);
    obj.add(mark);
  }
  return {
    obj,
    focusPoint: focusAbove(obj, 1.6),
    labelY: 2.8,
    update(i, ctx) {
      hinge.rotation.y = THREE.MathUtils.damp(hinge.rotation.y, i.state.open ? -1.6 : 0, 6, ctx.dt);
    },
  };
}

function boardView(inst: Instance): View {
  const city = inst.loc.t === 'world' && inst.loc.scene === 'ciudad';
  const TITLES: Record<string, [string, string]> = {
    secuencia_estrella: ['APRIETE EN ESTRELLA', '#ff7a3d'],
    higiene_cocina: ['HIGIENE PRIMERO', '#2a9d8f'],
    herramientas_hogar: ['¿LO REPARO O LLAMO?', '#5aa9ff'],
    rcp: ['CADENA DE SUPERVIVENCIA', '#ff5b8a'],
    ley_ohm: ['V = I × R', '#3a86ff'],
  };
  const [title, color] = TITLES[inst.params.topic ?? ''] ?? ['APRENDE AQUÍ', '#264653'];
  const obj = city ? infoPost() : poster(title, color, inst.params.topic === 'secuencia_estrella');
  return { obj, focusPoint: focusAbove(obj, city ? 1.8 : 0), labelY: city ? 2.5 : 0.8 };
}

// ───────────────────────── cocina ─────────────────────────

function sinkView(): View {
  const s = sinkUnit();
  const g = new THREE.Group();
  s.position.y = -0.92;
  g.add(s);
  const water = mesh(cyl(0.012, 0.012, 0.25, 8), mat('#a2d2ff', { transparent: true, opacity: 0.7, emissive: '#a2d2ff', emissiveIntensity: 0.2 }), 0, 0.02, -0.12, false);
  water.visible = false;
  g.add(water);
  let t = 0;
  return {
    obj: g,
    focusPoint: focusAbove(g, 0.15),
    update(_i, ctx) {
      t = Math.max(0, t - ctx.dt);
      water.visible = t > 0;
    },
    // Señal para mostrar el chorro de agua al lavar.
    ...{ splash: () => (t = 1.4) },
  } as View & { splash: () => void };
}

function fridgeView(): View {
  const f = fridge();
  return {
    obj: f.root,
    focusPoint: focusAbove(f.root, 1.3),
    contentsVisible: (i) => !!i.state.open,
    contentSlot: (i) => ({ parent: f.root, pos: f.shelves[i % f.shelves.length].clone().add(V(0, 0, Math.floor(i / f.shelves.length) * 0.12)) }),
    update(inst, ctx) {
      f.door.rotation.y = THREE.MathUtils.damp(f.door.rotation.y, inst.state.open ? -1.9 : 0, 7, ctx.dt);
    },
  };
}

function pantryView(): View {
  const u = upperCabinet(1.0);
  return {
    obj: u.root,
    focusPoint: focusAbove(u.root, 0),
    contentsVisible: (i) => !!i.state.open,
    contentSlot: (i) => ({ parent: u.root, pos: V(-0.25 + i * 0.25, 0.005, 0) }),
    update(inst, ctx) {
      u.door.rotation.y = THREE.MathUtils.damp(u.door.rotation.y, inst.state.open ? -1.8 : 0, 7, ctx.dt);
    },
  };
}

function drawerView(): View {
  const d = drawerFront(0.55);
  const g = new THREE.Group();
  g.add(d);
  return {
    obj: g,
    focusPoint: (out) => d.getWorldPosition(out).add(V(0, 0.08, 0.05)),
    contentsVisible: (i) => !!i.state.open,
    contentSlot: (i) => ({ parent: d, pos: V(-0.18 + (i % 4) * 0.12, 0.06, -0.24), rot: new THREE.Euler(0, Math.PI / 2, 0) }),
    update(inst, ctx) {
      d.position.z = THREE.MathUtils.damp(d.position.z, inst.state.open ? 0.4 : 0.03, 8, ctx.dt);
    },
  };
}

function lowerCabinetView(): View {
  const g = new THREE.Group();
  const cab = baseCabinet(0.8);
  cab.position.y = -0.45;
  g.add(cab);
  const door = cabinetDoor(0.76, 0.7);
  door.position.set(-0.38, -0.02, 0.31);
  g.add(door);
  return {
    obj: g,
    focusPoint: focusAbove(g, 0.1),
    contentsVisible: (i) => !!i.state.open,
    contentSlot: (i) => ({ parent: g, pos: V(-0.2 + i * 0.35, -0.35, 0.05) }),
    update(inst, ctx) {
      door.rotation.y = THREE.MathUtils.damp(door.rotation.y, inst.state.open ? -1.7 : 0, 7, ctx.dt);
    },
  };
}

function boardKView(): View {
  const b = cuttingBoard();
  return {
    obj: b.root,
    focusPoint: focusAbove(b.root, 0.1),
    placeOccupant: () => ({ parent: b.root, pos: V(0, 0.02, 0) }),
    update(inst) {
      b.stain.visible = !!inst.state.dirty;
    },
    closeUp() {
      const p = b.root.getWorldPosition(V());
      return { pos: p.clone().add(V(0, 0.75, 0.7)), look: p };
    },
  };
}

function vegView(inst: Instance): View {
  const v = vegetable(inst.params.kind ?? 'tomato');
  let last = -1;
  return {
    obj: v.root,
    focusPoint: focusAbove(v.root, 0.06),
    hold: { pos: [0, -0.06, 0.06], rot: [0, 0, 0] },
    update(i) {
      const c = Number(i.state.cut);
      if (c !== last) {
        v.setCut(c);
        last = c;
      }
    },
  };
}

function bowlView(): View {
  const b = bowl();
  return {
    obj: b.root,
    focusPoint: focusAbove(b.root, 0.12),
    hold: { pos: [0, -0.08, 0.12], rot: [0, 0, 0] },
    update(inst) {
      const eggs = Number(inst.state.eggs);
      b.content.visible = eggs > 0;
      const beaten = Number(inst.state.beaten);
      (b.content.material as THREE.MeshStandardMaterial).color.set(beaten >= 2 ? '#ffd60a' : '#fff3b0');
      b.content.scale.y = 0.6 + eggs * 0.3;
    },
  };
}

function utensilView(inst: Instance): View {
  let obj: THREE.Object3D;
  let fill: THREE.Mesh | null = null;
  if (inst.tags.includes('knife')) obj = knife();
  else if (inst.tags.includes('spatula')) obj = spatula();
  else if (inst.tags.includes('whisk')) obj = whisk();
  else if (inst.tags.includes('measure_spoon')) {
    const m = measureSpoon();
    obj = m.root;
    fill = m.fill;
  } else if (inst.tags.includes('sponge')) obj = sponge();
  else obj = mesh(rbox(0.1, 0.02, 0.02, 0.005), mat('#adb5bd'));
  const g = new THREE.Group();
  g.add(obj);
  return {
    obj: g,
    focusPoint: focusAbove(g, 0.05),
    hold: { pos: [0, -0.05, 0.08], rot: [0, -Math.PI / 2, -0.4] },
    update(i) {
      if (fill) fill.visible = !!i.state.filled;
    },
  };
}

function panView(inst: Instance): View {
  if (inst.tags.includes('pot')) {
    const p = pot();
    return { obj: p, focusPoint: focusAbove(p, 0.15), hold: { pos: [0.05, -0.05, 0.15], rot: [0, -Math.PI / 2, 0] } };
  }
  const p = pan();
  const eggMat = p.egg.material as THREE.MeshStandardMaterial;
  return {
    obj: p.root,
    focusPoint: focusAbove(p.root, 0.12),
    hold: { pos: [-0.2, -0.04, 0.12], rot: [0, -Math.PI / 2, 0] },
    update(i, ctx) {
      const s = i.state;
      p.oil.visible = Number(s.oil) > 0;
      p.oil.scale.setScalar(Math.min(1.2, 0.6 + Number(s.oil) / 40));
      const veg = Number(s.veg);
      p.veg.forEach((m, k) => (m.visible = veg > 0 && k % 3 < veg));
      const vd = Math.min(1, Number(s.vegDone) / 2);
      p.veg.forEach((m) => (m.scale.y = 1 - vd * 0.4));
      const eggs = Number(s.eggs);
      p.egg.visible = eggs > 0;
      const d = Number(s.eggDone);
      const burnt = Number(s.burnt);
      const base = new THREE.Color('#fff3b0').lerp(new THREE.Color('#ffd60a'), Math.min(1, d / 0.9));
      base.lerp(new THREE.Color('#e9c46a'), THREE.MathUtils.clamp((d - 1.2) / 1, 0, 1));
      base.lerp(new THREE.Color('#4a3020'), Math.min(1, burnt * 1.4));
      eggMat.color.copy(base);
      p.egg.scale.set(1, 0.12 + Math.min(1, d) * 0.25, 1);
      p.egg.rotation.y += ctx.dt * (Number(s.sinceStir) < 1 ? 3 : 0);
      p.smoke.visible = !!s.smoke || burnt > 0.15;
      if (p.smoke.visible) p.smoke.children.forEach((c, k) => (c.position.y = 0.1 + ((ctx.time * 0.3 + k * 0.08) % 0.35)));
    },
  };
}

function plateView(): View {
  const p = plate();
  const egg = mesh(sphere(0.07, 12, 8), mat('#ffd60a', { rough: 0.7, flat: true }), 0, 0.02, 0, false);
  egg.scale.set(1, 0.35, 1);
  p.dish.add(egg);
  const bits: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const b = mesh(box(0.014, 0.012, 0.014), mat(['#e63946', '#f8f9fa', '#52b788'][i % 3]), Math.cos(i * 2.1) * 0.05, 0.035, Math.sin(i * 2.1) * 0.05, false);
    p.dish.add(b);
    bits.push(b);
  }
  return {
    obj: p.root,
    focusPoint: focusAbove(p.root, 0.1),
    update(inst) {
      p.dish.visible = !!inst.state.served;
      if (!inst.state.served) return;
      const d = Number(inst.state.eggDone);
      const burnt = Number(inst.state.burnt);
      const c = new THREE.Color(d < 0.6 ? '#fff3b0' : '#ffd60a').lerp(new THREE.Color('#e9c46a'), THREE.MathUtils.clamp((d - 1.3) / 1, 0, 1)).lerp(new THREE.Color('#4a3020'), Math.min(1, burnt * 1.4));
      (egg.material as THREE.MeshStandardMaterial).color.copy(c);
      const veg = Number(inst.state.veg);
      bits.forEach((b, k) => (b.visible = k % 3 < veg));
    },
  };
}

function stoveView(): StoveView {
  const s = stoveUnit();
  const g = new THREE.Group();
  s.root.position.y = -0.5;
  g.add(s.root);
  return {
    obj: g,
    flames: s.flames,
    focusPoint: focusAbove(g, 0.1),
    update(inst, ctx) {
      s.ovenDoor.rotation.x = THREE.MathUtils.damp(s.ovenDoor.rotation.x, inst.state.open ? 1.3 : 0, 7, ctx.dt);
    },
  };
}

function burnerView(idx: number): View {
  const obj = new THREE.Group();
  return {
    obj,
    focusPoint: focusAbove(obj, 0.05),
    placeOccupant: () => ({ parent: obj, pos: V(0, 0.0, 0) }),
    update(inst, ctx) {
      const sv = ctx.view('oven_1') as StoveView | undefined;
      const f = sv?.flames[idx];
      if (!f) return;
      const h = Number(inst.state.heat);
      f.visible = h > 0;
      f.scale.setScalar(0.6 + h * 0.25 + Math.sin(ctx.time * 30 + idx) * 0.03);
    },
    closeUp() {
      const p = obj.getWorldPosition(V());
      return { pos: p.clone().add(V(0, 0.85, 0.75)), look: p };
    },
  };
}

function counterSpotView(): View {
  const obj = new THREE.Group();
  return { obj, focusPoint: focusAbove(obj, 0.08), placeOccupant: () => ({ parent: obj, pos: V(0, 0, 0) }) };
}

function timerView(): View {
  const t = kitchenTimer();
  return {
    obj: t.root,
    focusPoint: focusAbove(t.root, 0.1),
    update(inst, ctx) {
      if (inst.state.running) t.top.rotation.y = (Number(inst.state.remaining) / 120) * Math.PI * 2;
      t.root.rotation.z = inst.state.ringing ? Math.sin(ctx.time * 40) * 0.1 : 0;
    },
  };
}

function scaleView(): View {
  const s = kitchenScale();
  return { obj: s, focusPoint: focusAbove(s, 0.08), placeOccupant: () => ({ parent: s, pos: V(0, 0.035, 0) }) };
}

function simple(obj: THREE.Object3D, dy: number, hold?: View['hold']): View {
  return { obj, focusPoint: focusAbove(obj, dy), hold };
}

/** Crea la vista de una instancia según el modelo de su arquetipo. */
export function createView(model: string, inst: Instance): View {
  switch (model) {
    case 'car_hatch':
      return carView();
    case 'wheel':
      return wheelView(inst);
    case 'lug_nut':
      return lugView();
    case 'scissor_jack':
      return jackView();
    case 'lift_marker':
      return liftPointView();
    case 'chock':
      return simple(wheelChock(), 0.15, { pos: [0, -0.08, 0.1], rot: [0, 0, 0] });
    case 'cross_wrench':
      return simple(crossWrench(), 0.05, { pos: [0, -0.05, 0.15], rot: [Math.PI / 2, 0, 0] });
    case 'gauge':
      return simple(tireGauge(), 0.05, { pos: [0, -0.04, 0.06], rot: [0, 0, 0] });
    case 'gloves':
      return simple(gloves(), 0.05, { pos: [0, -0.05, 0.05], rot: [0, 0, 0] });
    case 'tool_rack':
      return rackView();
    case 'bay_sign':
      return simple(bayMarker(), 1.9);
    case 'character':
      return npcView(inst);
    case 'door':
      return doorView(inst);
    case 'poster':
      return boardView(inst);
    case 'sink':
      return sinkView();
    case 'fridge':
      return fridgeView();
    case 'cabinet_upper':
      return pantryView();
    case 'drawer':
      return drawerView();
    case 'cabinet_lower':
      return lowerCabinetView();
    case 'cutting_board':
      return boardKView();
    case 'veg':
      return vegView(inst);
    case 'egg':
      return simple(egg(), 0.06, { pos: [0, -0.04, 0.04], rot: [0, 0, 0] });
    case 'bowl':
      return bowlView();
    case 'salt':
      return simple(saltShaker(), 0.14, { pos: [0, -0.08, 0.05], rot: [0, 0, 0] });
    case 'oil_bottle':
      return simple(oilBottle(), 0.28, { pos: [0, -0.12, 0.05], rot: [0, 0, 0] });
    case 'utensil':
      return utensilView(inst);
    case 'pan':
      return panView(inst);
    case 'plate':
      return plateView();
    case 'trash':
      return simple(trashCan(), 0.65);
    case 'timer':
      return timerView();
    case 'scale':
      return scaleView();
    case 'none':
      if (inst.arch === 'hub') return hubView();
      if (inst.arch === 'car_trunk') return trunkView();
      if (inst.arch === 'burner') return burnerView(Number(inst.id.split('_')[1]) - 1);
      if (inst.arch === 'oven') return stoveView();
      if (inst.arch === 'counter_spot') return counterSpotView();
      if (inst.arch === 'chock_spot') {
        const v = anchorView(V(0, 0.15, 0));
        v.placeOccupant = () => ({ parent: v.obj, pos: V(0, 0, 0), rot: new THREE.Euler(0, Math.PI / 2, 0) });
        return v;
      }
      return anchorView(V(0, 0, 0));
    case 'npc':
      return npcView(inst);
    default:
      return createExtraView(model, inst) ?? simple(mesh(rbox(0.2, 0.2, 0.2, 0.04), mat('#ff006e')), 0.2);
  }
}
