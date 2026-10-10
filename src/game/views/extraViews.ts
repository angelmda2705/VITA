/**
 * Vistas 3D de las experiencias adicionales. Igual que el resto de las vistas,
 * solo LEEN el estado de la simulación para representarlo.
 */
import * as THREE from 'three';
import type { Instance } from '../../core/sim/types';
import { ROUND1, ROUND2 } from '../../core/library/factory';
import {
  aedCabinetModel,
  aedModel,
  angleValveModel,
  battery9vModel,
  bikeCrate,
  bikeTubeModel,
  bikeWheelModel,
  bottleModel,
  breadboardModel,
  breakerPanelModel,
  checkout,
  coolerCase,
  cordModel,
  engineStand,
  enginePart,
  faucetModel,
  gondola,
  homeToolModel,
  ledModel,
  listStand,
  manikinModel,
  multimeterModel,
  officeDesk,
  paperSheet,
  partsShelf,
  partsTrayModel,
  ppeStation,
  practiceBike,
  produceStand,
  productModel,
  resistorModel,
  shopToolModel,
  shoppingCart,
  slideSwitchModel,
  textBoard,
  toolboxModel,
  waterTub,
  conveyor,
} from '../models/propsExtra';
import { focusAbove, type SlotPlacement, type View, type ViewCtx } from './View';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const damp = THREE.MathUtils.damp;

function containerView(root: THREE.Object3D, slots: THREE.Vector3[], dy: number, visible?: (i: Instance) => boolean): View {
  return {
    obj: root,
    focusPoint: focusAbove(root, dy),
    contentsVisible: visible,
    contentSlot: (i) => ({ parent: root, pos: slots[i % slots.length].clone().add(V(0, Math.floor(i / slots.length) * 0.06, 0)) }),
  };
}

// ───────────────────────────── MOTOR ─────────────────────────────

function engineView(): View {
  const m = engineStand();
  const FIRING = [0, 2, 3, 1]; // orden de encendido 1-3-4-2 → fase de cada cilindro
  let ang = 0;
  return {
    obj: m.root,
    focusPoint: focusAbove(m.root, 1.45),
    labelY: 1.7,
    update(inst, ctx) {
      const s = inst.state;
      const np = Number(s.pistons);
      m.pistons.forEach((p, i) => (p.visible = i < np));
      m.crank.visible = !!s.crank;
      m.pan.visible = !!s.oilPan;
      m.gasket.visible = !!s.gasket;
      m.head.visible = !!s.head;
      m.cam.visible = !!s.cam;
      m.belt.visible = !!s.belt;
      m.plugs.visible = !!s.plugs;
      m.oilSheen.visible = !!s.oil && !s.oilPan;
      const run = !!s.running;
      if (run) ang += ctx.dt * 14;
      else if (s.turned && !s.plugs) ang = damp(ang, Math.ceil(ang / (Math.PI * 4)) * Math.PI * 4, 2, ctx.dt);
      m.crank.rotation.x = ang;
      m.flywheel.rotation.x = ang;
      m.cam.rotation.x = ang / 2;
      m.pistons.forEach((p, i) => (p.position.y = 0.14 - 0.035 + Math.cos(ang + FIRING[i] * Math.PI) * 0.035));
      m.eng.position.x = run ? Math.sin(ctx.time * 90) * 0.002 : 0;
    },
    closeUp() {
      const p = m.root.getWorldPosition(V());
      return { pos: p.clone().add(V(0.2, 1.75, 1.2)), look: p.clone().add(V(0, 0.95, 0)) };
    },
  };
}

const PART_TAGS = ['crankshaft', 'piston', 'cylinder_head', 'head_gasket', 'camshaft', 'timing_belt', 'oil_pan', 'spark_plugs'];

function partView(inst: Instance): View {
  const tag = inst.tags.find((t) => PART_TAGS.includes(t)) ?? '';
  const g = enginePart(tag);
  const big = tag === 'crankshaft' || tag === 'camshaft' || tag === 'cylinder_head' || tag === 'head_gasket' || tag === 'oil_pan';
  return { obj: g, focusPoint: focusAbove(g, 0.1), hold: { pos: [0, -0.06, 0.18], rot: [0, big ? Math.PI / 2 : 0, 0], scale: 1 } };
}

function shopToolView(inst: Instance): View {
  const g = shopToolModel(inst.tags);
  const pump = inst.tags.includes('pump');
  return { obj: g, focusPoint: focusAbove(g, pump ? 0.6 : 0.08), hold: pump ? { pos: [0, -0.5, 0.15], rot: [0, 0, 0] } : { pos: [0, -0.04, 0.1], rot: [0, 0, 0] } };
}

function shelfPartsView(inst: Instance): View {
  const m = inst.id === 'bike_crate' ? bikeCrate() : partsShelf();
  return containerView(m.root, m.slots, inst.id === 'bike_crate' ? 0.75 : 1.65);
}

// ───────────────────────────── BICICLETA ─────────────────────────────

function bikeView(): View {
  const b = practiceBike();
  let spin = 0;
  return {
    obj: b.root,
    focusPoint: focusAbove(b.root, 1.2),
    labelY: 1.5,
    placeOccupant: () => ({ parent: b.rearMount, pos: V() }),
    update(inst, ctx) {
      b.brakeL.rotation.z = damp(b.brakeL.rotation.z, inst.state.brakeOpen ? 0.5 : 0, 8, ctx.dt);
      b.brakeR.rotation.z = damp(b.brakeR.rotation.z, inst.state.brakeOpen ? -0.5 : 0, 8, ctx.dt);
      b.qr.rotation.x = damp(b.qr.rotation.x, inst.state.qrOpen ? -1.4 : 0, 8, ctx.dt);
      spin = inst.state.spun ? Math.min(spin + ctx.dt * 4, 8) : 0;
      b.frontWheel.rotation.x += spin * ctx.dt * 0.4;
    },
    closeUp() {
      const p = b.rearMount.getWorldPosition(V());
      return { pos: p.clone().add(V(0, 0.55, 1.2).applyAxisAngle(V(0, 1, 0), b.root.rotation.y + Math.PI / 2)), look: p };
    },
  };
}

function bikeWheelView(): View {
  const w = bikeWheelModel();
  const inner = new THREE.Group();
  inner.add(w.root);
  const obj = new THREE.Group();
  obj.add(inner);
  const tireMat = (w.tire.material as THREE.MeshStandardMaterial).clone();
  w.tire.material = tireMat;
  return {
    obj,
    focusPoint: focusAbove(obj, 0.2),
    hold: { pos: [0, 0.95, 0.42], rot: [0, 0, 0] },
    contentsVisible: () => false,
    contentSlot: () => ({ parent: obj, pos: V() }),
    update(inst, ctx) {
      const lying = inst.loc.t === 'world';
      inner.rotation.z = lying ? Math.PI / 2 : 0;
      inner.position.y = lying ? 0.05 : 0;
      const p = Number(inst.state.pressure);
      const flat = p < 20;
      w.tire.visible = true;
      w.tire.position.x = inst.state.tireOn ? 0 : 0.07;
      w.tire.rotation.z = inst.state.tireOn ? 0 : 0.25;
      w.tire.scale.set(1, flat ? 0.97 : 1, 1);
      w.tire.position.y = flat && inst.state.tireOn ? -0.012 : 0;
      w.tube.visible = !!inst.state.tubeIn && !inst.state.tireOn;
      if (inst.loc.t === 'slot') {
        const bike = ctx.world.get(inst.loc.slot);
        if (bike?.state.spun) w.root.rotation.x += ctx.dt * 5;
      }
    },
  };
}

function bikeTubeView(): View {
  const t = bikeTubeModel();
  return {
    obj: t.root,
    focusPoint: focusAbove(t.root, 0.08),
    hold: { pos: [0, -0.04, 0.2], rot: [0.4, 0, 0] },
    update(inst) {
      t.patch.visible = !!inst.state.patched;
      t.glue.visible = !!inst.state.glued && !inst.state.patched;
      (t.glue.material as THREE.MeshStandardMaterial).roughness = inst.state.glueDry ? 0.9 : 0.05;
      t.mark.visible = !!inst.state.holeFound && !inst.state.patched;
      t.root.scale.setScalar(Number(inst.state.pressure) > 0 ? 1.15 : 1);
    },
  };
}

function tubView(): View {
  const t = waterTub();
  let timer = 0;
  let last = false;
  return {
    obj: t.root,
    focusPoint: focusAbove(t.root, 0.75),
    update(_inst, ctx) {
      const tube = ctx.world.withTag('bike_tube')[0];
      const found = !!tube?.state.holeFound;
      if (found && !last) timer = 3;
      last = found;
      timer = Math.max(0, timer - ctx.dt);
      t.bubbles.visible = timer > 0;
      t.bubbles.children.forEach((b, i) => (b.position.y = 0.65 + ((ctx.time * 0.25 + i * 0.03) % 0.08)));
    },
  };
}

// ───────────────────────────── CASA ─────────────────────────────

function faucetView(): View {
  const f = faucetModel();
  return {
    obj: f.root,
    focusPoint: focusAbove(f.root, 0.25),
    labelY: 0.5,
    update(inst, ctx) {
      const s = inst.state;
      const valve = ctx.world.get(inst.params.valve);
      const pressure = valve?.state.pos !== 'closed';
      f.handle.visible = !!s.handle;
      f.nut.visible = !!s.nut;
      f.washer.visible = !s.nut && s.washer !== 'none';
      (f.washer.material as THREE.MeshStandardMaterial).color.set(s.washer === 'new' ? '#111111' : '#6b4f3a');
      f.handle.rotation.y = damp(f.handle.rotation.y, s.running ? -1.4 : 0, 6, ctx.dt);
      f.stream.visible = !!s.running && !!s.handle && pressure;
      const drips = Number(s.drips);
      f.spray.visible = drips >= 3;
      if (f.spray.visible) f.spray.scale.setScalar(0.9 + Math.sin(ctx.time * 30) * 0.08);
      f.drops.forEach((d, i) => {
        const on = drips > 0 && drips < 3 && !f.stream.visible;
        d.visible = on;
        if (on) d.position.y = 0.09 - ((ctx.time * (0.25 * drips) + i * 0.5) % 1) * 0.12;
      });
    },
    closeUp() {
      const p = f.root.getWorldPosition(V());
      return { pos: p.clone().add(V(0, 0.45, 0.65)), look: p.clone().add(V(0, -0.1, 0)) };
    },
  };
}

function valveView(): View {
  const v = angleValveModel();
  return {
    obj: v.root,
    focusPoint: focusAbove(v.root, 0.05),
    update(inst, ctx) {
      const target = inst.state.pos === 'closed' ? Math.PI / 2 : inst.state.pos === 'half' ? Math.PI / 4 : 0;
      v.handle.rotation.z = damp(v.handle.rotation.z, target, 6, ctx.dt);
    },
    closeUp() {
      const p = v.root.getWorldPosition(V());
      return { pos: p.clone().add(V(0.15, 0.35, 0.75)), look: p };
    },
  };
}

function toolboxView(): View {
  const t = toolboxModel();
  return {
    obj: t.root,
    focusPoint: focusAbove(t.root, 0.4),
    contentsVisible: (i) => !!i.state.open,
    contentSlot: (i) => ({ parent: t.root, pos: V(-0.18 + (i % 4) * 0.12, 0.25, 0.02), rot: new THREE.Euler(0, Math.PI / 2, 0) }),
    update(inst, ctx) {
      t.lid.rotation.x = damp(t.lid.rotation.x, inst.state.open ? -1.9 : 0, 7, ctx.dt);
    },
  };
}

function homeToolView(inst: Instance): View {
  const g = homeToolModel(inst.tags);
  return { obj: g, focusPoint: focusAbove(g, 0.06), hold: { pos: [0, -0.04, 0.08], rot: [0, 0, 0] } };
}

function breakerView(): View {
  const b = breakerPanelModel();
  return {
    obj: b.root,
    focusPoint: focusAbove(b.root, 0),
    update(inst, ctx) {
      b.door.rotation.y = damp(b.door.rotation.y, inst.state.examined ? -1.8 : 0, 6, ctx.dt);
      b.tag.visible = !!inst.state.circuitOff;
      b.lever.position.y = 0.15 - 3 * 0.09 + (inst.state.circuitOff ? -0.012 : 0.008);
    },
  };
}

// ───────────────────────────── SÚPER ─────────────────────────────

function shelfView(inst: Instance): View {
  const m = inst.id === 'shelf_eggs' ? coolerCase() : inst.id === 'shelf_veg' ? produceStand() : gondola('ABARROTES');
  return containerView(m.root, m.slots, 1.2);
}

function productView(inst: Instance): View {
  const s = inst.state;
  const g = productModel(String(s.cat), Number(s.qty), String(s.quality), Number(s.price), inst.name);
  return { obj: g, focusPoint: focusAbove(g, 0.12), labelY: 0.3, hold: { pos: [0, -0.08, 0.12], rot: [0, 0, 0] } };
}

function cartView(): View {
  const c = shoppingCart();
  return containerView(c.root, c.slots, 1.0);
}

function registerView(): View {
  const r = checkout();
  return {
    obj: r.root,
    focusPoint: focusAbove(r.root, 1.2),
    update(inst) {
      r.screen.emissiveIntensity = inst.state.paid ? 1.2 : 0.25;
    },
  };
}

// ───────────────────────────── FÁBRICA ─────────────────────────────

function conveyorView(): View {
  const c = conveyor();
  const cur = new Map<string, THREE.Vector3>();
  const target = (line: Instance, b: Instance): THREE.Vector3 => {
    const idx = Number(b.params.idx);
    if (b.state.decided) {
      if (b.state.verdict === 'ok') return V(c.stationX + 1.2 + idx * 0.3, c.beltY, 0);
      return V(c.stationX - 0.1 + (idx % 4) * 0.15, 0.12, 0.85 + Math.floor(idx / 4) * 0.15);
    }
    return V(c.stationX - (idx - Number(line.state.cursor)) * 0.45, c.beltY, 0);
  };
  return {
    obj: c.root,
    focusPoint: (out) => c.root.getWorldPosition(out).add(V(c.stationX, c.beltY + 0.5, 0.2)),
    labelY: 2.6,
    contentSlot: (_i, _n, item) => ({ parent: c.root, pos: (cur.get(item.id) ?? V()).clone() }),
    update(line, ctx) {
      const run = !!line.state.running;
      c.green.emissiveIntensity = run ? 2 : 0.1;
      c.red.emissiveIntensity = run ? 0.1 : 1.5;
      if (run) for (const r of c.rollers) r.rotation.y += ctx.dt * 6;
      for (const b of ctx.world.withTag('bottle')) {
        if (b.params.line !== line.id) continue;
        const t = target(line, b);
        const p = cur.get(b.id);
        if (!p) cur.set(b.id, t.clone());
        else {
          p.x = damp(p.x, t.x, 5, ctx.dt);
          p.y = damp(p.y, t.y, 5, ctx.dt);
          p.z = damp(p.z, t.z, 5, ctx.dt);
        }
      }
    },
    closeUp() {
      const p = c.root.getWorldPosition(V()).add(V(c.stationX, c.beltY, 0));
      return { pos: p.clone().add(V(0, 0.45, 1.0)), look: p.clone().add(V(0, 0.1, 0)) };
    },
  };
}

function bottleView(): View {
  const b = bottleModel();
  return {
    obj: b.root,
    focusPoint: focusAbove(b.root, 0.28),
    labelY: 0.4,
    update(inst, ctx) {
      const line = ctx.world.get(inst.params.line);
      const round = Number(line?.state.round ?? 1);
      const d = (round === 2 ? ROUND2 : ROUND1)[Number(inst.params.idx)] ?? 'ok';
      b.water.scale.y = d === 'fill' ? 0.09 : 0.17;
      b.water.position.y = d === 'fill' ? 0.05 : 0.09;
      b.cap.visible = d !== 'cap';
      b.label.rotation.z = d === 'label' ? 0.4 : 0;
      b.label.position.y = d === 'label' ? 0.07 : 0.09;
    },
  };
}

const FLOW_LINES = [
  '1. Lavado de botella → 2. Llenado → 3. Taponado → 4. Etiquetado → 5. INSPECCIÓN → 6. Empaque → 7. Almacén',
  'Criterios: nivel de llenado a la marca · tapa puesta · etiqueta derecha.',
  'Hoja de verificación: cuenta cada defecto.  Pareto: ataca primero el más frecuente.',
  'PDCA: Planear → Hacer → Verificar → Actuar.',
];
const FINANCE_LINES = ['Costo = materiales + mano de obra + insumos', 'Precio = Costo + Margen', 'Utilidad = Ingreso − Costo', 'Todo acuerdo, por escrito.'];

function boardTextView(inst: Instance): View {
  const g = inst.arch === 'biz_board' ? textBoard('finanzas', 'FINANZAS BÁSICAS', FINANCE_LINES, '#5e60ce') : textBoard('flujo', 'PROCESO DE EMBOTELLADO', FLOW_LINES, '#fb8500', 2.4, 1.3);
  return { obj: g, focusPoint: focusAbove(g, 0), labelY: 0.9 };
}

// ───────────────────────────── PRIMEROS AUXILIOS ─────────────────────────────

function manikinView(): View {
  const m = manikinModel();
  let last = -1;
  let t = 9;
  return {
    obj: m.root,
    focusPoint: focusAbove(m.root, 0.35),
    labelY: 0.7,
    placeOccupant: () => ({ parent: m.root, pos: V(0.48, 0, -0.12) }),
    update(inst, ctx) {
      const c = Number(inst.state.compressions);
      if (last >= 0 && c > last) t = 0;
      last = c;
      t += ctx.dt;
      m.chest.position.y = t < 1.6 ? 0.12 - Math.abs(Math.sin(t * Math.PI * 3.7)) * 0.03 : 0.12;
    },
    closeUp() {
      const p = m.root.getWorldPosition(V());
      return { pos: p.clone().add(V(0.9, 1.3, 0.6)), look: p.clone().add(V(0, 0.1, 0)) };
    },
  };
}

function aedView(): View {
  const a = aedModel();
  return {
    obj: a.root,
    focusPoint: focusAbove(a.root, 0.2),
    hold: { pos: [0, -0.12, 0.1], rot: [0, 0, 0] },
    update(inst, ctx) {
      const placed = inst.loc.t === 'slot';
      a.screen.emissiveIntensity = inst.state.on ? 0.8 : 0;
      a.button.emissiveIntensity = inst.state.analyzed ? 1 + Math.sin(ctx.time * 10) : 0;
      a.pads.visible = placed && !!inst.state.pads;
    },
  };
}

function aedCabinetView(): View {
  const c = aedCabinetModel();
  return {
    obj: c.root,
    focusPoint: focusAbove(c.root, 0),
    contentsVisible: () => true,
    contentSlot: () => ({ parent: c.root, pos: V(0, -0.2, 0.08) }),
    update(inst, ctx) {
      c.door.rotation.y = damp(c.door.rotation.y, inst.state.open ? -1.7 : 0, 7, ctx.dt);
    },
  };
}

function cordView(): View {
  const c = cordModel();
  return {
    obj: c.root,
    focusPoint: (out) => c.root.getWorldPosition(out).add(V(-0.3, 0.3, 0.1)),
    labelY: 0.6,
    update(inst, ctx) {
      const live = !!inst.state.live;
      c.sparks.visible = live && Math.sin(ctx.time * 23) > 0.2;
      c.sparks.children.forEach((s, i) => (s.rotation.y = ctx.time * 9 + i));
      c.plug.position.copy(live ? c.plugIn : c.plugOut);
      c.plug.rotation.x = live ? Math.PI / 2 : 0;
    },
  };
}

// ───────────────────────────── ELECTRÓNICA ─────────────────────────────

function breadboardView(): View {
  const g = breadboardModel();
  return {
    obj: g,
    focusPoint: focusAbove(g, 0.2),
    labelY: 0.4,
    closeUp() {
      const p = g.getWorldPosition(V()).add(V(0, 0, 0.12));
      return { pos: p.clone().add(V(0, 0.55, 0.55)), look: p };
    },
  };
}

function socketView(inst: Instance): View {
  const obj = new THREE.Group();
  const accept = inst.params.accept;
  return {
    obj,
    focusPoint: focusAbove(obj, 0.04),
    labelY: 0.15,
    placeOccupant: () => (accept === 'battery' ? { parent: obj, pos: V(-0.03, 0, 0.12) } : { parent: obj, pos: V() }),
  };
}

function switchView(): View {
  const s = slideSwitchModel();
  return {
    obj: s.root,
    focusPoint: focusAbove(s.root, 0.04),
    labelY: 0.15,
    update(inst, ctx) {
      s.knob.position.x = damp(s.knob.position.x, inst.state.closed ? 0.008 : -0.008, 12, ctx.dt);
    },
  };
}

function resistorView(inst: Instance): View {
  const g = resistorModel(String(inst.state.bands ?? '').split('-'));
  return { obj: g, focusPoint: focusAbove(g, 0.04), labelY: 0.12, hold: { pos: [0, -0.03, 0.06], rot: [0, 0, 0] } };
}

function ledView(): View {
  const l = ledModel();
  return {
    obj: l.root,
    focusPoint: focusAbove(l.root, 0.06),
    labelY: 0.14,
    hold: { pos: [0, -0.03, 0.06], rot: [0, 0, 0] },
    update(inst, ctx) {
      const c = ctx.world.withTag('circuit')[0];
      const inSock = inst.loc.t === 'slot';
      const bright = inSock && c?.state.ledOn ? Number(c.state.brightness) : 0;
      l.dome.color.set(inst.state.burnt ? '#2b1d14' : '#ff4d6d');
      l.dome.emissiveIntensity = bright * 3;
      l.light.intensity = bright * 0.8;
    },
  };
}

function trayView(): View {
  const t = partsTrayModel();
  return containerView(t.root, t.slots, 0.1);
}

// ───────────────────────────── NEGOCIOS ─────────────────────────────

function deskView(): View {
  const d = officeDesk();
  return { obj: d, focusPoint: focusAbove(d, 1.0), labelY: 1.4 };
}

function docView(): View {
  const p = paperSheet('reporte', 'REPORTE DE SERVICIO');
  return { obj: p, focusPoint: focusAbove(p, 0.05), labelY: 0.25 };
}

/** Vistas de las experiencias adicionales; null si el modelo no pertenece a ellas. */
export function createExtraView(model: string, inst: Instance): View | null {
  switch (model) {
    case 'engine_stand':
      return engineView();
    case 'engine_part':
      return partView(inst);
    case 'shop_tool':
      return shopToolView(inst);
    case 'parts_shelf':
      return shelfPartsView(inst);
    case 'bicycle':
      return bikeView();
    case 'bike_wheel':
      return bikeWheelView();
    case 'bike_tube':
      return bikeTubeView();
    case 'water_tub':
      return tubView();
    case 'faucet':
      return faucetView();
    case 'angle_valve':
      return valveView();
    case 'toolbox':
      return toolboxView();
    case 'home_tool':
      return homeToolView(inst);
    case 'breaker_panel':
      return breakerView();
    case 'shelf':
      return shelfView(inst);
    case 'product':
      return productView(inst);
    case 'cart':
      return cartView();
    case 'shopping_list': {
      const g = listStand();
      return { obj: g, focusPoint: focusAbove(g, 0.1), labelY: 0.4 };
    }
    case 'register':
      return registerView();
    case 'conveyor':
      return conveyorView();
    case 'bottle':
      return bottleView();
    case 'ppe_station': {
      const g = ppeStation();
      return { obj: g, focusPoint: focusAbove(g, 1.4), labelY: 2.2 };
    }
    case 'flow_board':
      return boardTextView(inst);
    case 'manikin':
      return manikinView();
    case 'aed':
      return aedView();
    case 'aed_cabinet':
      return aedCabinetView();
    case 'extension_cord':
      return cordView();
    case 'breadboard':
      return breadboardView();
    case 'bb_socket':
      return socketView(inst);
    case 'bb_switch':
      return switchView();
    case 'resistor':
      return resistorView(inst);
    case 'led':
      return ledView();
    case 'battery9v': {
      const g = battery9vModel();
      return { obj: g, focusPoint: focusAbove(g, 0.1), labelY: 0.18, hold: { pos: [0, -0.04, 0.06], rot: [0, 0, 0] } };
    }
    case 'multimeter': {
      const g = multimeterModel();
      return { obj: g, focusPoint: focusAbove(g, 0.06), labelY: 0.16, hold: { pos: [0, -0.04, 0.08], rot: [0, 0, 0] } };
    }
    case 'parts_tray':
      return trayView();
    case 'biz_desk':
      return deskView();
    case 'biz_doc':
      return docView();
    default:
      return null;
  }
}

export type { SlotPlacement, ViewCtx };
