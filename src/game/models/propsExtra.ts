/**
 * Modelos estilizados de las experiencias adicionales (motor, bicicleta, casa, súper,
 * fábrica, primeros auxilios, electrónica y negocios). Formas redondeadas, colores
 * saturados y piezas separadas donde la simulación necesita mostrar estados.
 */
import * as THREE from 'three';
import { box, capsule, cyl, lathe, mesh, rbox, sphere, torus } from '../art/geo';
import { mat } from '../art/materials';
import { paintTex, signTex } from '../art/textures';
import { bakeTree } from '../art/bake';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Cilindro entre dos puntos (tubos, cables, varillas). */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, seg = 8): THREE.Mesh {
  const len = a.distanceTo(b);
  const c = mesh(cyl(r, r, len, seg), m);
  c.position.copy(a).add(b).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return c;
}

/** Cable suave que pasa por varios puntos. */
export function cable(points: THREE.Vector3[], r: number, m: THREE.Material, seg = 32): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  return mesh(new THREE.TubeGeometry(curve, seg, r, 6, false), m);
}

function textPlane(tex: THREE.Texture, w: number, h: number, emissive = 0): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, transparent: true });
  if (emissive) {
    m.emissive = new THREE.Color('#ffffff');
    m.emissiveMap = tex;
    m.emissiveIntensity = emissive;
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}

const C = {
  steel: mat('#b8c2cc', { metal: 0.65, rough: 0.35 }),
  dark: mat('#2b2d42', { rough: 0.5, metal: 0.3 }),
  black: mat('#1d1d22', { rough: 0.6 }),
  alu: mat('#a9b4c2', { metal: 0.55, rough: 0.4 }),
  chrome: mat('#e3e9f0', { metal: 0.9, rough: 0.15 }),
  white: mat('#f8f9fa', { rough: 0.5 }),
  copper: mat('#c77d3a', { metal: 0.7, rough: 0.35 }),
  wood: mat('#c08552', { rough: 0.7 }),
};

// ═══════════════════════════════ MOTOR ═══════════════════════════════

export interface EngineModel {
  root: THREE.Group;
  eng: THREE.Group;
  block: THREE.Mesh;
  pistons: THREE.Group[];
  crank: THREE.Group;
  pan: THREE.Mesh;
  gasket: THREE.Mesh;
  head: THREE.Group;
  cam: THREE.Group;
  belt: THREE.Group;
  plugs: THREE.Group;
  flywheel: THREE.Mesh;
  oilSheen: THREE.Mesh;
}

export function engineStand(): EngineModel {
  const root = new THREE.Group();
  const red = mat('#d62828', { rough: 0.45, metal: 0.2 });
  root.add(mesh(rbox(1.0, 0.06, 0.62, 0.02), C.dark, 0, 0.05, 0));
  for (const x of [-0.45, 0.45]) for (const z of [-0.26, 0.26]) root.add(mesh(sphere(0.045, 8, 6), C.black, x, 0.045, z, false));
  root.add(mesh(rbox(0.12, 0.8, 0.12, 0.03), red, -0.5, 0.45, 0));
  root.add(mesh(cyl(0.11, 0.11, 0.05, 18), C.dark, -0.42, 0.9, 0).rotateZ(Math.PI / 2));
  const eng = new THREE.Group();
  eng.position.set(0.0, 0.92, 0);
  root.add(eng);
  const blockM = mat('#5c677d', { rough: 0.55, metal: 0.35 });
  const block = mesh(rbox(0.66, 0.34, 0.34, 0.05), blockM, 0, 0, 0);
  eng.add(block);
  // Cilindros vistos desde arriba.
  for (let i = 0; i < 4; i++) eng.add(mesh(cyl(0.062, 0.062, 0.006, 18), C.black, -0.225 + i * 0.15, 0.171, 0, false));
  // Nervaduras laterales del bloque.
  for (let i = 0; i < 5; i++) eng.add(mesh(box(0.02, 0.26, 0.012), blockM, -0.3 + i * 0.15, -0.02, 0.172));
  const pistons: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Group();
    p.add(mesh(cyl(0.056, 0.056, 0.07, 18), C.alu));
    p.add(mesh(torus(0.056, 0.004, 4, 18), C.dark, 0, 0.02, 0, false).rotateX(Math.PI / 2));
    p.add(mesh(box(0.026, 0.17, 0.02), C.steel, 0, -0.11, 0));
    p.position.set(-0.225 + i * 0.15, 0.14, 0);
    eng.add(p);
    pistons.push(p);
  }
  const crank = new THREE.Group();
  crank.add(mesh(cyl(0.024, 0.024, 0.72, 10), C.steel).rotateZ(Math.PI / 2));
  for (let i = 0; i < 4; i++) crank.add(mesh(rbox(0.05, 0.1, 0.03, 0.01), C.steel, -0.225 + i * 0.15, i === 0 || i === 3 ? 0.04 : -0.04, 0));
  crank.position.set(0, -0.2, 0);
  eng.add(crank);
  const pan = mesh(rbox(0.6, 0.13, 0.3, 0.04), mat('#264653', { rough: 0.4, metal: 0.3 }), 0, -0.25, 0);
  eng.add(pan);
  const oilSheen = mesh(box(0.5, 0.005, 0.22), mat('#e9c46a', { rough: 0.1, metal: 0.2, emissive: '#7a5c00', emissiveIntensity: 0.3 }), 0, -0.19, 0, false);
  eng.add(oilSheen);
  const gasket = mesh(rbox(0.66, 0.012, 0.34, 0.005), C.copper, 0, 0.177, 0, false);
  eng.add(gasket);
  const head = new THREE.Group();
  head.add(mesh(rbox(0.66, 0.14, 0.32, 0.04), C.alu, 0, 0.255, 0));
  head.add(mesh(rbox(0.6, 0.05, 0.22, 0.02), mat('#e63946', { rough: 0.35 }), 0, 0.35, 0));
  eng.add(head);
  const cam = new THREE.Group();
  cam.add(mesh(cyl(0.016, 0.016, 0.66, 8), C.dark).rotateZ(Math.PI / 2));
  for (let i = 0; i < 8; i++) cam.add(mesh(sphere(0.022, 8, 6), C.dark, -0.27 + i * 0.077, i % 2 ? 0.012 : -0.012, 0, false));
  cam.position.set(0, 0.385, 0);
  eng.add(cam);
  const plugs = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    plugs.add(mesh(cyl(0.012, 0.012, 0.06, 8), C.white, -0.225 + i * 0.15, 0.39, 0.1, false));
    plugs.add(mesh(cyl(0.008, 0.008, 0.03, 6), C.black, -0.225 + i * 0.15, 0.43, 0.1, false));
  }
  eng.add(plugs);
  const belt = new THREE.Group();
  belt.position.set(0.355, 0.09, 0);
  belt.rotation.y = Math.PI / 2;
  const loop = mesh(torus(0.3, 0.012, 6, 32), C.black, 0, 0, 0, false);
  loop.scale.set(0.28, 1, 1);
  belt.add(loop);
  belt.add(mesh(cyl(0.07, 0.07, 0.03, 18), C.steel, 0, 0.27, 0).rotateX(Math.PI / 2));
  belt.add(mesh(cyl(0.04, 0.04, 0.03, 18), C.steel, 0, -0.28, 0).rotateX(Math.PI / 2));
  eng.add(belt);
  const flywheel = mesh(cyl(0.14, 0.14, 0.03, 24), C.dark, -0.36, -0.2, 0).rotateZ(Math.PI / 2) as THREE.Mesh;
  eng.add(flywheel);
  // Marca de sincronización en el volante.
  flywheel.add(mesh(box(0.03, 0.012, 0.012), mat('#ffd166', { emissive: '#ffd166', emissiveIntensity: 0.4 }), 0, 0.016, 0.12, false));
  return { root, eng, block, pistons, crank, pan, gasket, head, cam, belt, plugs, flywheel, oilSheen };
}

/** Pieza suelta del motor (para el estante y la mano). */
export function enginePart(tag: string): THREE.Group {
  const g = new THREE.Group();
  switch (tag) {
    case 'crankshaft':
      g.add(mesh(cyl(0.024, 0.024, 0.66, 10), C.steel).rotateZ(Math.PI / 2));
      for (let i = 0; i < 4; i++) g.add(mesh(rbox(0.05, 0.1, 0.03, 0.01), C.steel, -0.225 + i * 0.15, i === 0 || i === 3 ? 0.04 : -0.04, 0));
      break;
    case 'piston':
      g.add(mesh(cyl(0.056, 0.056, 0.07, 18), C.alu, 0, 0.1, 0));
      g.add(mesh(torus(0.056, 0.004, 4, 18), C.dark, 0, 0.12, 0, false).rotateX(Math.PI / 2));
      g.add(mesh(box(0.026, 0.17, 0.02), C.steel, 0, -0.01, 0));
      g.add(mesh(torus(0.03, 0.01, 6, 14), C.steel, 0, -0.1, 0));
      break;
    case 'cylinder_head':
      g.add(mesh(rbox(0.62, 0.13, 0.3, 0.04), C.alu, 0, 0.065, 0));
      for (let i = 0; i < 4; i++) g.add(mesh(cyl(0.03, 0.03, 0.01, 10), C.dark, -0.225 + i * 0.15, 0.135, 0, false));
      break;
    case 'head_gasket': {
      const t = paintTex('gasket', 256, 128, (c, w, h) => {
        c.fillStyle = '#c77d3a';
        c.beginPath();
        c.roundRect(2, 2, w - 4, h - 4, 18);
        c.fill();
        c.fillStyle = '#3b2a1a';
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.arc(36 + i * 61, h / 2, 24, 0, Math.PI * 2);
          c.fill();
        }
      });
      const p = mesh(new THREE.PlaneGeometry(0.62, 0.3), new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide, alphaTest: 0.5 }), 0, 0.005, 0, false);
      p.rotation.x = -Math.PI / 2;
      g.add(p);
      break;
    }
    case 'camshaft':
      g.add(mesh(cyl(0.016, 0.016, 0.62, 8), C.dark).rotateZ(Math.PI / 2));
      for (let i = 0; i < 8; i++) g.add(mesh(sphere(0.022, 8, 6), C.dark, -0.27 + i * 0.077, i % 2 ? 0.012 : -0.012, 0, false));
      break;
    case 'timing_belt': {
      const l = mesh(torus(0.16, 0.012, 6, 28), C.black, 0, 0.012, 0);
      l.rotation.x = Math.PI / 2;
      l.scale.set(1, 0.55, 1);
      g.add(l);
      break;
    }
    case 'oil_pan':
      g.add(mesh(rbox(0.56, 0.12, 0.28, 0.04), mat('#264653', { rough: 0.4, metal: 0.3 }), 0, 0.06, 0));
      break;
    case 'spark_plugs':
      g.add(mesh(rbox(0.2, 0.04, 0.08, 0.01), mat('#ffd166'), 0, 0.02, 0));
      for (let i = 0; i < 4; i++) {
        g.add(mesh(cyl(0.011, 0.011, 0.07, 8), C.white, -0.075 + i * 0.05, 0.075, 0, false));
        g.add(mesh(cyl(0.007, 0.007, 0.025, 6), C.black, -0.075 + i * 0.05, 0.12, 0, false));
      }
      break;
    default:
      g.add(mesh(rbox(0.15, 0.1, 0.1, 0.02), C.steel));
  }
  return g;
}

/** Herramientas del taller (bahía 2 y estación de bicis). */
export function shopToolModel(tags: string[]): THREE.Group {
  const g = new THREE.Group();
  const has = (t: string) => tags.includes(t);
  if (has('torque_wrench')) {
    g.add(rod(V(0, 0, -0.22), V(0, 0, 0.22), 0.012, C.chrome));
    g.add(mesh(capsule(0.02, 0.12, 4, 10), C.black, 0, 0, 0.22).rotateX(Math.PI / 2));
    g.add(mesh(cyl(0.028, 0.028, 0.03, 14), C.chrome, 0, 0, -0.24));
    g.add(mesh(cyl(0.022, 0.022, 0.005, 14), mat('#ffd166', { emissive: '#ffd166', emissiveIntensity: 0.2 }), 0, 0.016, 0.05, false));
  } else if (has('ring_compressor')) {
    g.add(mesh(cyl(0.06, 0.06, 0.07, 18, ), C.chrome, 0, 0.035, 0));
    g.add(mesh(rbox(0.04, 0.03, 0.03, 0.008), C.black, 0.07, 0.035, 0));
  } else if (has('oil_can')) {
    g.add(mesh(cyl(0.05, 0.06, 0.1, 16), mat('#e63946', { rough: 0.35, metal: 0.4 }), 0, 0.05, 0));
    g.add(rod(V(0.02, 0.1, 0), V(0.1, 0.2, 0), 0.006, C.chrome));
    g.add(mesh(torus(0.025, 0.006, 6, 12), C.dark, -0.05, 0.08, 0));
  } else if (has('pump')) {
    g.add(mesh(rbox(0.22, 0.02, 0.08, 0.01), C.black, 0, 0.01, 0));
    g.add(mesh(cyl(0.03, 0.03, 0.5, 14), mat('#3a86ff', { rough: 0.3, metal: 0.3 }), 0, 0.27, 0));
    g.add(rod(V(-0.12, 0.56, 0), V(0.12, 0.56, 0), 0.015, C.black));
    g.add(mesh(cyl(0.04, 0.04, 0.02, 18), C.white, 0, 0.12, 0.035).rotateX(Math.PI / 2));
    g.add(cable([V(0.02, 0.1, 0), V(0.12, 0.2, 0.05), V(0.1, 0.4, 0.04)], 0.006, C.black, 12));
  } else if (has('tire_lever')) {
    for (const s of [-1, 1]) {
      const l = mesh(rbox(0.025, 0.006, 0.15, 0.003), mat('#3a86ff', { rough: 0.4 }), s * 0.016, 0.004, 0);
      l.rotation.y = s * 0.12;
      g.add(l);
    }
  } else if (has('patch_kit')) {
    g.add(mesh(rbox(0.12, 0.035, 0.08, 0.01), mat('#2a9d8f', { rough: 0.5 }), 0, 0.018, 0));
    g.add(mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshStandardMaterial({ map: signTex('PARCHES', '#2a9d8f', '#ffffff', 256, 128) }), 0, 0.037, 0, false).rotateX(-Math.PI / 2));
  } else g.add(mesh(rbox(0.15, 0.05, 0.05, 0.01), C.steel));
  return g;
}

/** Estante metálico de refacciones. */
export function partsShelf(): { root: THREE.Group; slots: THREE.Vector3[] } {
  const root = new THREE.Group();
  const m = mat('#457b9d', { rough: 0.4, metal: 0.3 });
  for (const x of [-0.8, 0.8]) for (const z of [-0.2, 0.2]) root.add(mesh(box(0.04, 1.6, 0.04), m, x, 0.8, z));
  const slots: THREE.Vector3[] = [];
  for (const y of [0.35, 0.85, 1.35]) {
    root.add(mesh(rbox(1.66, 0.03, 0.46, 0.01), C.steel, 0, y, 0));
    for (let i = 0; i < 6; i++) slots.push(V(-0.65 + i * 0.26, y + 0.02, 0.02));
  }
  const sign = textPlane(signTex('REFACCIONES', '#457b9d', '#ffffff', 512, 110), 0.9, 0.19);
  sign.position.set(0, 1.55, 0.25);
  root.add(sign);
  bakeTree(root);
  return { root, slots };
}

/** Caja de herramientas de bicicleta (banco bajo). */
export function bikeCrate(): { root: THREE.Group; slots: THREE.Vector3[] } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.9, 0.6, 0.5, 0.05), mat('#06d6a0', { rough: 0.5 }), 0, 0.3, 0));
  root.add(mesh(rbox(0.94, 0.04, 0.54, 0.02), C.dark, 0, 0.62, 0));
  const sign = textPlane(signTex('TALLER DE BICIS', '#06d6a0', '#073b4c', 512, 110), 0.7, 0.15);
  sign.position.set(0, 0.35, 0.256);
  root.add(sign);
  return { root, slots: [V(-0.28, 0.64, 0), V(0, 0.64, 0.05), V(0.28, 0.64, -0.02), V(0.15, 0.64, -0.15)] };
}

// ═══════════════════════════════ BICICLETA ═══════════════════════════════

function spokedWheel(): { root: THREE.Group; tire: THREE.Mesh; tube: THREE.Mesh } {
  const root = new THREE.Group();
  const tire = mesh(torus(0.33, 0.035, 10, 32), C.black);
  tire.rotation.y = Math.PI / 2;
  root.add(tire);
  const rimM = mat('#cfd8dc', { metal: 0.7, rough: 0.3 });
  const rim = mesh(torus(0.3, 0.012, 6, 32), rimM);
  rim.rotation.y = Math.PI / 2;
  root.add(rim);
  for (let i = 0; i < 12; i++) {
    const sp = mesh(cyl(0.003, 0.003, 0.6, 4), rimM, 0, 0, 0, false);
    sp.rotation.x = (i / 12) * Math.PI;
    root.add(sp);
  }
  root.add(mesh(cyl(0.03, 0.03, 0.1, 10), rimM, 0, 0, 0, false).rotateZ(Math.PI / 2));
  // Rueda libre (piñones) del lado derecho.
  root.add(mesh(cyl(0.05, 0.05, 0.03, 16), C.dark, 0.04, 0, 0, false).rotateZ(Math.PI / 2));
  const tube = mesh(torus(0.315, 0.017, 8, 32), mat('#d62828', { rough: 0.6 }), 0, 0, 0, false);
  tube.rotation.y = Math.PI / 2;
  tube.visible = false;
  root.add(tube);
  return { root, tire, tube };
}

export interface BikeModel {
  root: THREE.Group;
  frontWheel: THREE.Group;
  rearMount: THREE.Group;
  brakeL: THREE.Mesh;
  brakeR: THREE.Mesh;
  qr: THREE.Mesh;
}

/** Bicicleta de práctica montada en un soporte de taller (la rueda trasera es otra instancia). */
export function practiceBike(): BikeModel {
  const root = new THREE.Group();
  const lift = new THREE.Group();
  lift.position.y = 0.14;
  root.add(lift);
  const frame = mat('#06d6a0', { rough: 0.3, metal: 0.3 });
  const fw = spokedWheel();
  fw.root.position.set(0, 0.37, -0.52);
  lift.add(fw.root);
  const t = (a: THREE.Vector3, b: THREE.Vector3, r = 0.022, m: THREE.Material = frame) => lift.add(rod(a, b, r, m));
  t(V(0, 0.37, 0.52), V(0, 0.42, 0.05));
  t(V(0, 0.42, 0.05), V(0, 0.78, 0.2));
  t(V(0, 0.78, 0.2), V(0, 0.37, 0.52));
  t(V(0, 0.42, 0.05), V(0, 0.82, -0.38));
  t(V(0, 0.78, 0.2), V(0, 0.82, -0.38));
  t(V(0, 0.82, -0.38), V(0, 0.37, -0.52), 0.02);
  t(V(0, 0.82, -0.38), V(0, 1.0, -0.42), 0.02);
  t(V(-0.25, 1.0, -0.42), V(0.25, 1.0, -0.42), 0.016, C.black);
  lift.add(mesh(rbox(0.12, 0.05, 0.26, 0.025), C.black, 0, 0.88, 0.24));
  t(V(0, 0.78, 0.2), V(0, 0.86, 0.24), 0.015, C.black);
  lift.add(mesh(cyl(0.09, 0.09, 0.02, 20), C.dark, 0.05, 0.42, 0.05, false).rotateZ(Math.PI / 2));
  // Freno en V trasero: dos brazos que se abren.
  const armM = mat('#adb5bd', { metal: 0.6, rough: 0.3 });
  const brakeL = mesh(rbox(0.012, 0.11, 0.02, 0.004), armM, -0.05, 0.66, 0.44, false);
  const brakeR = mesh(rbox(0.012, 0.11, 0.02, 0.004), armM, 0.05, 0.66, 0.44, false);
  lift.add(brakeL, brakeR);
  lift.add(rod(V(-0.05, 0.72, 0.44), V(0.05, 0.72, 0.44), 0.003, C.dark));
  const qr = mesh(rbox(0.012, 0.012, 0.09, 0.004), mat('#e63946', { rough: 0.4 }), -0.07, 0.37, 0.52, false);
  lift.add(qr);
  const rearMount = new THREE.Group();
  rearMount.position.set(0, 0.37, 0.52);
  lift.add(rearMount);
  // Soporte de taller con pinza en el tubo del asiento.
  const standM = mat('#2b2d42', { rough: 0.4, metal: 0.4 });
  root.add(mesh(rbox(0.5, 0.03, 0.08, 0.01), standM, 0.2, 0.015, 0.1));
  root.add(mesh(rbox(0.08, 0.03, 0.5, 0.01), standM, 0.2, 0.015, 0.1));
  root.add(rod(V(0.2, 0, 0.1), V(0.2, 0.82, 0.1), 0.025, standM));
  root.add(rod(V(0.2, 0.82, 0.1), V(0.02, 0.86, 0.14), 0.018, standM));
  root.add(mesh(rbox(0.06, 0.06, 0.06, 0.015), mat('#e63946'), 0.02, 0.86, 0.14));
  for (const o of [brakeL, brakeR, qr]) o.userData.noBake = true;
  bakeTree(root);
  return { root, frontWheel: fw.root, rearMount, brakeL, brakeR, qr };
}

export function bikeWheelModel(): { root: THREE.Group; tire: THREE.Mesh; tube: THREE.Mesh } {
  return spokedWheel();
}

export function bikeTubeModel(): { root: THREE.Group; patch: THREE.Mesh; glue: THREE.Mesh; mark: THREE.Mesh } {
  const root = new THREE.Group();
  const loop = mesh(torus(0.17, 0.018, 8, 28), mat('#d62828', { rough: 0.6 }), 0, 0, 0);
  loop.rotation.x = Math.PI / 2;
  root.add(loop);
  root.add(mesh(cyl(0.006, 0.006, 0.05, 6), C.chrome, 0.17, 0, 0, false).rotateZ(Math.PI / 2));
  const glue = mesh(sphere(0.026, 10, 6), mat('#f1faee', { rough: 0.05, transparent: true, opacity: 0.8 }), 0, 0, 0.17, false);
  glue.scale.set(1, 0.4, 1.4);
  const patch = mesh(rbox(0.05, 0.012, 0.05, 0.004), mat('#111', { rough: 0.8 }), 0, 0.012, 0.17, false);
  const mark = mesh(torus(0.03, 0.004, 4, 16), mat('#ffd166', { emissive: '#ffd166', emissiveIntensity: 0.6 }), 0, 0.02, 0.17, false);
  mark.rotation.x = Math.PI / 2;
  root.add(glue, patch, mark);
  return { root, patch, glue, mark };
}

export function waterTub(): { root: THREE.Group; bubbles: THREE.Group } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.5, 0.45, 0.3, 0.03), C.dark, 0, 0.225, 0));
  const tub = mesh(lathe([[0, 0], [0.3, 0], [0.34, 0.2], [0.36, 0.22], [0, 0.22]], 24), mat('#90e0ef', { rough: 0.3 }), 0, 0.45, 0);
  tub.scale.set(1, 1, 0.7);
  root.add(tub);
  const water = mesh(cyl(0.33, 0.33, 0.01, 24), mat('#48cae4', { rough: 0.05, transparent: true, opacity: 0.75 }), 0, 0.64, 0, false);
  water.scale.set(1, 1, 0.7);
  root.add(water);
  const bubbles = new THREE.Group();
  for (let i = 0; i < 8; i++) bubbles.add(mesh(sphere(0.012 + (i % 3) * 0.005, 8, 6), mat('#ffffff', { transparent: true, opacity: 0.8, rough: 0.1 }), Math.cos(i * 1.7) * 0.08, 0.65, Math.sin(i * 1.7) * 0.05, false));
  bubbles.visible = false;
  root.add(bubbles);
  return { root, bubbles };
}

// ═══════════════════════════════ CASA ═══════════════════════════════

/** Mueble de lavabo abierto por debajo (para ver la llave de paso). */
export function vanity(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat('#8ecae6', { rough: 0.55 });
  g.add(mesh(rbox(1.1, 0.06, 0.55, 0.02), mat('#f1e9da', { rough: 0.3 }), 0, 0.86, 0));
  for (const x of [-0.52, 0.52]) g.add(mesh(rbox(0.05, 0.83, 0.5, 0.02), wood, x, 0.415, 0));
  g.add(mesh(rbox(1.0, 0.05, 0.48, 0.02), wood, 0, 0.12, 0));
  const basin = mesh(lathe([[0, 0], [0.16, 0.01], [0.21, 0.08], [0.22, 0.11], [0.2, 0.11], [0.19, 0.09], [0.15, 0.03], [0, 0.03]], 24), C.white, 0, 0.8, 0.02);
  basin.scale.set(1, 1, 0.75);
  g.add(basin);
  // Tubería: desagüe en "P" y alimentación.
  g.add(rod(V(0, 0.8, 0.02), V(0, 0.55, 0.02), 0.022, C.chrome));
  g.add(mesh(torus(0.06, 0.022, 8, 16, Math.PI), C.chrome, 0.06, 0.55, 0.02, false).rotateZ(Math.PI));
  g.add(rod(V(0.12, 0.55, 0.02), V(0.12, 0.6, -0.27), 0.022, C.chrome));
  // Espejo.
  g.add(mesh(rbox(0.8, 0.9, 0.03, 0.04), mat('#ffd166', { rough: 0.4 }), 0, 1.65, -0.26));
  g.add(mesh(new THREE.PlaneGeometry(0.72, 0.82), mat('#d8eefc', { metal: 0.1, rough: 0.15, emissive: '#bde0fe', emissiveIntensity: 0.25 }), 0, 1.65, -0.24, false));
  return g;
}

export function faucetModel(): { root: THREE.Group; handle: THREE.Group; nut: THREE.Mesh; stream: THREE.Mesh; drops: THREE.Mesh[]; spray: THREE.Mesh; washer: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(mesh(cyl(0.05, 0.055, 0.02, 18), C.chrome, 0, 0.01, 0));
  root.add(mesh(cyl(0.022, 0.025, 0.12, 14), C.chrome, 0, 0.07, 0));
  const spout = mesh(torus(0.08, 0.016, 8, 16, Math.PI / 2), C.chrome, 0, 0.13, 0.08, false);
  spout.rotation.set(0, Math.PI / 2, 0);
  root.add(spout);
  root.add(mesh(cyl(0.018, 0.016, 0.03, 12), C.chrome, 0, 0.115, 0.16));
  const nut = mesh(cyl(0.03, 0.03, 0.03, 6), C.chrome, 0, 0.145, 0);
  root.add(nut);
  const washer = mesh(torus(0.015, 0.006, 6, 12), C.black, 0, 0.165, 0, false);
  washer.rotation.x = Math.PI / 2;
  root.add(washer);
  const handle = new THREE.Group();
  handle.position.set(0, 0.17, 0);
  handle.add(mesh(sphere(0.022, 12, 8), C.chrome));
  for (const r of [0, Math.PI / 2]) handle.add(mesh(capsule(0.012, 0.08, 3, 8), C.chrome, 0, 0.01, 0).rotateZ(Math.PI / 2).rotateX(r));
  handle.add(mesh(sphere(0.012, 8, 6), mat('#3a86ff', { emissive: '#3a86ff', emissiveIntensity: 0.2 }), 0, 0.024, 0, false));
  root.add(handle);
  const waterM = mat('#a2d2ff', { transparent: true, opacity: 0.65, emissive: '#a2d2ff', emissiveIntensity: 0.25, rough: 0.05 });
  const stream = mesh(cyl(0.008, 0.01, 0.12, 8), waterM, 0, 0.04, 0.16, false);
  stream.visible = false;
  root.add(stream);
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const d = mesh(sphere(0.008, 8, 6), waterM, 0, 0.09, 0.16, false);
    d.scale.y = 1.5;
    d.visible = false;
    root.add(d);
    drops.push(d);
  }
  const spray = mesh(new THREE.ConeGeometry(0.12, 0.35, 12, 1, true), waterM, 0, 0.32, 0, false);
  spray.visible = false;
  root.add(spray);
  return { root, handle, nut, stream, drops, spray, washer };
}

export function angleValveModel(): { root: THREE.Group; handle: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(rod(V(0, 0, -0.18), V(0, 0, 0), 0.012, C.copper));
  root.add(mesh(cyl(0.022, 0.022, 0.06, 12), C.chrome, 0, 0, 0).rotateX(Math.PI / 2));
  root.add(cable([V(0, 0.02, 0.01), V(0, 0.2, 0.03), V(0, 0.42, 0.06)], 0.008, mat('#adb5bd', { metal: 0.7, rough: 0.35 }), 10));
  const handle = mesh(sphere(0.03, 12, 8), mat('#e3e9f0', { metal: 0.8, rough: 0.2 }), 0, 0, 0.045);
  handle.scale.set(1.4, 0.5, 0.5);
  root.add(handle);
  return { root, handle };
}

export function toolboxModel(): { root: THREE.Group; lid: THREE.Group } {
  const root = new THREE.Group();
  const red = mat('#e63946', { rough: 0.35, metal: 0.3 });
  root.add(mesh(rbox(0.56, 0.24, 0.28, 0.03), red, 0, 0.12, 0));
  const lid = new THREE.Group();
  lid.position.set(0, 0.24, -0.14);
  lid.add(mesh(rbox(0.56, 0.08, 0.28, 0.03), red, 0, 0.04, 0.14));
  lid.add(mesh(rbox(0.3, 0.03, 0.04, 0.01), C.dark, 0, 0.1, 0.14));
  root.add(lid);
  return { root, lid };
}

export function homeToolModel(tags: string[]): THREE.Group {
  const g = new THREE.Group();
  if (tags.includes('screwdriver')) {
    g.add(mesh(capsule(0.016, 0.08, 4, 10), mat('#ffd166', { rough: 0.4 }), 0, 0, 0.06).rotateX(Math.PI / 2));
    g.add(rod(V(0, 0, 0), V(0, 0, -0.14), 0.004, C.chrome));
  } else if (tags.includes('adjustable_wrench')) {
    g.add(mesh(rbox(0.03, 0.012, 0.2, 0.005), C.chrome, 0, 0, 0));
    g.add(mesh(rbox(0.07, 0.014, 0.05, 0.008), C.chrome, 0, 0, -0.11));
    g.add(mesh(cyl(0.008, 0.008, 0.03, 8), C.dark, 0.01, 0, -0.08).rotateZ(Math.PI / 2));
  } else if (tags.includes('pliers')) {
    for (const s of [-1, 1]) {
      const h = mesh(rbox(0.016, 0.01, 0.12, 0.004), mat('#e63946'), s * 0.018, 0, 0.05);
      h.rotation.y = s * 0.15;
      g.add(h);
    }
    g.add(mesh(rbox(0.035, 0.012, 0.06, 0.006), C.chrome, 0, 0, -0.04));
  } else if (tags.includes('washer')) {
    const w = mesh(torus(0.014, 0.006, 8, 16), C.black, 0, 0.006, 0);
    w.rotation.x = Math.PI / 2;
    g.add(w);
    g.add(mesh(rbox(0.06, 0.004, 0.08, 0.002), mat('#fdf6e3'), 0, 0.001, 0, false));
  } else g.add(mesh(rbox(0.1, 0.03, 0.03, 0.01), C.steel));
  return g;
}

export function breakerPanelModel(): { root: THREE.Group; door: THREE.Group; tag: THREE.Mesh; lever: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.42, 0.56, 0.1, 0.02), mat('#adb5bd', { metal: 0.4, rough: 0.4 }), 0, 0, 0.05));
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 2; c++) root.add(mesh(rbox(0.07, 0.035, 0.03, 0.006), C.black, -0.06 + c * 0.12, 0.15 - r * 0.09, 0.1, false));
  const lever = mesh(rbox(0.03, 0.02, 0.03, 0.006), mat('#e63946'), 0.06, 0.15 - 3 * 0.09, 0.125, false);
  root.add(lever);
  const tag = mesh(new THREE.PlaneGeometry(0.08, 0.06), new THREE.MeshStandardMaterial({ map: signTex('NO USAR', '#e63946', '#ffffff', 256, 160), side: THREE.DoubleSide }), 0.06, 0.15 - 3 * 0.09 - 0.06, 0.13, false);
  tag.visible = false;
  root.add(tag);
  const door = new THREE.Group();
  door.position.set(-0.21, 0, 0.1);
  door.add(mesh(rbox(0.42, 0.56, 0.02, 0.02), mat('#ced4da', { metal: 0.3, rough: 0.4 }), 0.21, 0, 0.01));
  door.add(mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: signTex('⚡ 127 V', '#ffd166', '#2b2d42', 256, 128) }), 0.21, 0.18, 0.022, false));
  root.add(door);
  return { root, door, tag, lever };
}

/** Contacto con marcas de quemadura (decoración junto al tablero). */
export function burntOutlet(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(0.08, 0.12, 0.015, 0.008), C.white, 0, 0, 0.008));
  const soot = mesh(new THREE.CircleGeometry(0.07, 16), mat('#3a2a20', { transparent: true, opacity: 0.6 }), 0.01, 0.03, 0.017, false);
  g.add(soot);
  for (const y of [0.025, -0.025]) for (const x of [-0.012, 0.012]) g.add(mesh(box(0.004, 0.012, 0.004), C.black, x, y, 0.018, false));
  return g;
}

// ═══════════════════════════════ SÚPER ═══════════════════════════════

export function coolerCase(): { root: THREE.Group; slots: THREE.Vector3[] } {
  const root = new THREE.Group();
  root.add(mesh(rbox(2.2, 2.0, 0.75, 0.05), C.white, 0, 1.0, 0));
  root.add(mesh(box(2.0, 1.55, 0.02), mat('#cfe9ff', { transparent: true, opacity: 0.25, rough: 0.05 }), 0, 1.05, 0.38, false));
  root.add(mesh(box(2.0, 1.5, 0.6), mat('#e7f5ff', { rough: 0.6 }), 0, 1.05, 0.0));
  for (const y of [0.55, 1.0, 1.45]) root.add(mesh(box(1.96, 0.02, 0.55), C.steel, 0, y, 0.05));
  const sign = textPlane(signTex('HUEVO Y LÁCTEOS', '#118ab2', '#ffffff', 768, 128), 1.6, 0.27, 0.4);
  sign.position.set(0, 1.9, 0.38);
  root.add(sign);
  const slots = [V(-0.6, 1.01, 0.12), V(0, 1.01, 0.12), V(0.6, 1.01, 0.12)];
  // Productos de relleno (leche, yogur) para que el anaquel no se vea vacío.
  const fill = [mat('#ffffff'), mat('#ff99c8'), mat('#ffd166')];
  for (let i = 0; i < 10; i++) root.add(mesh(rbox(0.12, 0.22, 0.1, 0.02), fill[i % 3], -0.9 + i * 0.2, 0.67, 0.1));
  for (let i = 0; i < 10; i++) root.add(mesh(cyl(0.05, 0.05, 0.1, 10), fill[(i + 1) % 3], -0.9 + i * 0.2, 1.51, 0.1));
  return { root, slots };
}

export function produceStand(): { root: THREE.Group; slots: THREE.Vector3[] } {
  const root = new THREE.Group();
  const wood = mat('#b5835a', { rough: 0.7 });
  root.add(mesh(rbox(2.2, 0.75, 0.9, 0.04), wood, 0, 0.375, 0));
  const crates = [mat('#d62828'), mat('#f8f9fa'), mat('#52b788'), mat('#f4a261')];
  const slots: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i++) {
    const x = -0.82 + i * 0.55;
    const c = mesh(rbox(0.5, 0.12, 0.7, 0.02), wood, x, 0.82, 0);
    c.rotation.x = 0.25;
    root.add(c);
    for (let k = 0; k < 6; k++) root.add(mesh(sphere(0.045, 10, 8), crates[i], x - 0.15 + (k % 3) * 0.15, 0.88 - Math.floor(k / 3) * 0.04, -0.2 + Math.floor(k / 3) * 0.15, false));
    slots.push(V(x, 0.92, 0.22));
  }
  slots.push(V(0.82, 0.92, -0.1), V(-0.82, 0.92, -0.1));
  root.add(rod(V(-1.05, 0.75, -0.42), V(-1.05, 2.0, -0.42), 0.03, wood));
  root.add(rod(V(1.05, 0.75, -0.42), V(1.05, 2.0, -0.42), 0.03, wood));
  const sign = textPlane(signTex('FRUTAS Y VERDURAS', '#2d6a4f', '#ffffff', 768, 128), 1.8, 0.3);
  sign.position.set(0, 2.0, -0.4);
  root.add(sign);
  return { root, slots };
}

export function gondola(title: string): { root: THREE.Group; slots: THREE.Vector3[] } {
  const root = new THREE.Group();
  const m = mat('#f1f1f1', { rough: 0.5 });
  root.add(mesh(rbox(2.2, 1.7, 0.08, 0.02), m, 0, 0.85, -0.25));
  const slots: THREE.Vector3[] = [];
  const fill = [mat('#e63946'), mat('#3a86ff'), mat('#ffd166'), mat('#8338ec'), mat('#06d6a0')];
  for (const [li, y] of [0.15, 0.6, 1.05, 1.5].entries()) {
    root.add(mesh(rbox(2.2, 0.04, 0.5, 0.01), m, 0, y, 0));
    root.add(mesh(box(2.2, 0.05, 0.01), mat('#ffd166'), 0, y - 0.01, 0.255, false));
    if (li === 1) for (let i = 0; i < 5; i++) slots.push(V(-0.8 + i * 0.4, y + 0.02, 0.05));
    else for (let i = 0; i < 9; i++) root.add(mesh(rbox(0.16, 0.24, 0.16, 0.02), fill[(i + li) % 5], -0.9 + i * 0.225, y + 0.14, -0.05));
  }
  const sign = textPlane(signTex(title, '#e76f51', '#ffffff', 512, 110), 1.1, 0.24, 0.3);
  sign.position.set(0, 1.85, -0.2);
  root.add(sign);
  return { root, slots };
}

function priceTag(price: number, bad = false): THREE.Mesh {
  const t = paintTex('price' + price + bad, 128, 64, (c, w, h) => {
    c.fillStyle = bad ? '#ff006e' : '#ffd166';
    c.beginPath();
    c.roundRect(2, 2, w - 4, h - 4, 10);
    c.fill();
    c.fillStyle = '#2b2d42';
    c.font = '900 40px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('$' + price, w / 2, h / 2 + 2);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}

/** Producto del súper según su categoría y presentación. */
export function productModel(cat: string, qty: number, quality: string, price: number, name: string): THREE.Group {
  const g = new THREE.Group();
  const card = mat('#e9d8a6', { rough: 0.8 });
  if (cat === 'egg') {
    const cols = qty >= 30 ? 6 : qty >= 12 ? 6 : 3;
    const rows = qty >= 30 ? 5 : 2;
    const w = cols * 0.045 + 0.02;
    const d = rows * 0.045 + 0.02;
    g.add(mesh(rbox(w, 0.04, d, 0.01), card, 0, 0.02, 0));
    const shell = mat('#fff8ec', { rough: 0.6 });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const e = mesh(sphere(0.019, 8, 6), shell, -w / 2 + 0.032 + c * 0.045, 0.045, -d / 2 + 0.032 + r * 0.045, false);
      e.scale.y = 1.25;
      g.add(e);
    }
  } else if (cat === 'tomato') {
    g.add(mesh(rbox(0.22, 0.03, 0.16, 0.01), mat('#ffffff'), 0, 0.015, 0));
    const tm = mat(quality === 'bad' ? '#9d2a2a' : '#e63946', { rough: 0.35 });
    for (let i = 0; i < 5; i++) g.add(mesh(sphere(0.04, 12, 8), tm, -0.06 + (i % 3) * 0.06, 0.06 + Math.floor(i / 3) * 0.05, -0.03 + Math.floor(i / 3) * 0.04, false));
    if (quality === 'bad') for (let i = 0; i < 3; i++) g.add(mesh(sphere(0.012, 6, 4), mat('#5c3d1e'), -0.05 + i * 0.05, 0.1, 0.02, false));
  } else if (cat === 'onion') {
    const o = mesh(sphere(0.05, 12, 10), mat('#f8f1e5', { rough: 0.5 }), 0, 0.05, 0);
    o.scale.y = 0.9;
    g.add(o, mesh(new THREE.ConeGeometry(0.015, 0.04, 6), mat('#c9a26b'), 0, 0.1, 0, false));
  } else if (cat === 'chile') {
    g.add(mesh(rbox(0.14, 0.02, 0.1, 0.008), mat('#ffffff'), 0, 0.01, 0));
    for (let i = 0; i < 4; i++) {
      const c = mesh(capsule(0.009, 0.05, 3, 8), mat('#2d6a4f', { rough: 0.3 }), -0.045 + i * 0.03, 0.03, 0, false);
      c.rotation.x = Math.PI / 2;
      g.add(c);
    }
  } else if (cat === 'oil') {
    const s = qty === 1 && price > 30 ? 1 : 0.8;
    g.add(mesh(cyl(0.04 * s, 0.045 * s, 0.24 * s, 14), mat('#ffd60a', { transparent: true, opacity: 0.85, rough: 0.1 }), 0, 0.12 * s, 0));
    g.add(mesh(cyl(0.018, 0.018, 0.03, 10), mat('#e63946'), 0, 0.255 * s, 0));
  } else if (cat === 'extra' && /refresco/i.test(name)) {
    g.add(mesh(cyl(0.05, 0.05, 0.3, 14), mat('#3b1f12', { transparent: true, opacity: 0.9, rough: 0.1 }), 0, 0.15, 0));
    g.add(mesh(cyl(0.052, 0.052, 0.08, 14), mat('#e63946'), 0, 0.17, 0));
    g.add(mesh(cyl(0.017, 0.017, 0.03, 10), mat('#e63946'), 0, 0.315, 0));
  } else {
    g.add(mesh(rbox(0.16, 0.06, 0.1, 0.015), mat('#7f5539'), 0, 0.03, 0));
    g.add(mesh(rbox(0.12, 0.004, 0.06, 0.002), mat('#ffd166'), 0, 0.062, 0, false));
  }
  const tag = priceTag(price, quality === 'bad');
  tag.position.set(0, 0.012, 0.12);
  tag.rotation.x = -0.6;
  g.add(tag);
  return g;
}

export function shoppingCart(): { root: THREE.Group; slots: THREE.Vector3[] } {
  const root = new THREE.Group();
  const wire = mat('#adb5bd', { metal: 0.7, rough: 0.3 });
  const mesh2 = mat('#ced4da', { metal: 0.5, rough: 0.3, transparent: true, opacity: 0.35 });
  root.add(mesh(rbox(0.5, 0.02, 0.8, 0.01), wire, 0, 0.55, 0));
  for (const x of [-0.25, 0.25]) root.add(mesh(box(0.012, 0.35, 0.8), mesh2, x, 0.72, 0, false));
  root.add(mesh(box(0.5, 0.35, 0.012), mesh2, 0, 0.72, -0.4, false));
  root.add(mesh(box(0.5, 0.35, 0.012), mesh2, 0, 0.72, 0.4, false));
  for (const x of [-0.25, 0.25]) for (const y of [0.55, 0.9]) root.add(mesh(box(0.02, 0.02, 0.8), wire, x, y, 0, false));
  for (let i = 0; i < 6; i++) root.add(mesh(box(0.5, 0.008, 0.008), wire, 0, 0.6 + i * 0.05, 0.4, false));
  root.add(rod(V(-0.25, 0.9, 0.5), V(0.25, 0.9, 0.5), 0.018, mat('#e63946')));
  for (const s of [-1, 1]) root.add(rod(V(s * 0.25, 0.9, 0.5), V(s * 0.25, 0.85, 0.4), 0.008, wire));
  for (const x of [-0.2, 0.2]) for (const z of [-0.32, 0.32]) {
    root.add(rod(V(x, 0.55, z), V(x, 0.06, z), 0.01, wire));
    root.add(mesh(cyl(0.05, 0.05, 0.03, 12), C.black, x, 0.05, z).rotateZ(Math.PI / 2));
  }
  const slots: THREE.Vector3[] = [];
  for (let i = 0; i < 12; i++) slots.push(V(-0.12 + (i % 2) * 0.24, 0.57 + Math.floor(i / 6) * 0.12, -0.28 + (Math.floor(i / 2) % 3) * 0.26));
  return { root, slots };
}

export function listStand(): THREE.Group {
  const g = new THREE.Group();
  g.add(rod(V(0, -1.05, 0), V(0, 0, 0), 0.02, C.dark));
  g.add(mesh(rbox(0.36, 0.02, 0.26, 0.01), C.dark, 0, 0, 0));
  const t = paintTex('lista', 256, 320, (c, w, h) => {
    c.fillStyle = '#fffdf5';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e63946';
    c.fillRect(0, 0, w, 48);
    c.fillStyle = '#fff';
    c.font = '900 30px system-ui, sans-serif';
    c.fillText('MANDADO', 54, 34);
    c.fillStyle = '#264653';
    c.font = '600 24px system-ui, sans-serif';
    ['☐ 8 huevos', '☐ 4 jitomates', '☐ 1 cebolla', '☐ chile serrano', '☐ aceite', '', 'Presupuesto: $150'].forEach((l, i) => c.fillText(l, 22, 92 + i * 34));
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
  p.rotation.x = -Math.PI / 2 + 0.5;
  p.position.y = 0.03;
  g.add(p);
  return g;
}

export function checkout(): { root: THREE.Group; screen: THREE.MeshStandardMaterial } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.9, 0.9, 1.9, 0.04), mat('#2a9d8f', { rough: 0.5 }), 0, 0.45, 0));
  root.add(mesh(box(0.6, 0.02, 1.5), C.black, 0, 0.91, 0.1));
  root.add(mesh(rbox(0.3, 0.2, 0.25, 0.03), C.dark, 0.1, 1.02, -0.7));
  const screen = new THREE.MeshStandardMaterial({ color: '#1b263b', emissive: new THREE.Color('#06d6a0'), emissiveIntensity: 0.25 });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.14), screen);
  sc.position.set(-0.06, 1.05, -0.7);
  sc.rotation.y = -Math.PI / 2;
  root.add(sc);
  root.add(mesh(rbox(0.16, 0.05, 0.16, 0.02), mat('#adb5bd', { metal: 0.6 }), 0, 0.94, -0.35));
  root.add(mesh(box(0.1, 0.005, 0.1), mat('#ff006e', { emissive: '#ff006e', emissiveIntensity: 0.8 }), 0, 0.97, -0.35, false));
  return { root, screen };
}

// ═══════════════════════════════ FÁBRICA ═══════════════════════════════

export interface ConveyorModel {
  root: THREE.Group;
  stationX: number;
  beltY: number;
  green: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  rollers: THREE.Mesh[];
  nozzle: THREE.Mesh;
}

export function conveyor(): ConveyorModel {
  const root = new THREE.Group();
  const frame = mat('#adb5bd', { metal: 0.6, rough: 0.35 });
  const beltY = 0.9;
  root.add(mesh(box(12.4, 0.08, 0.5), C.dark, 0, beltY - 0.04, 0));
  for (let i = 0; i < 7; i++) for (const z of [-0.22, 0.22]) root.add(mesh(box(0.06, beltY - 0.08, 0.06), frame, -6 + i * 2, (beltY - 0.08) / 2, z));
  root.add(mesh(box(12.4, 0.06, 0.04), mat('#ffd166'), 0, beltY + 0.02, -0.27));
  root.add(mesh(box(12.4, 0.06, 0.04), mat('#ffd166'), 0, beltY + 0.02, 0.27));
  const rollers: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const r = mesh(cyl(0.03, 0.03, 0.48, 8), frame, -6 + i * 0.52, beltY - 0.06, 0, false);
    r.rotation.x = Math.PI / 2;
    root.add(r);
    rollers.push(r);
  }
  // Máquinas: llenadora, taponadora y etiquetadora.
  const machine = (x: number, color: string, label: string, h: number) => {
    const m = mat(color, { rough: 0.45, metal: 0.2 });
    root.add(mesh(rbox(1.1, h, 0.4, 0.05), m, x, beltY + h / 2 + 0.35, -0.55));
    root.add(mesh(rbox(1.1, 0.12, 0.9, 0.04), m, x, beltY + 0.42, -0.15));
    const s = textPlane(signTex(label, color, '#ffffff', 512, 110), 0.9, 0.19, 0.2);
    s.position.set(x, beltY + 0.62, 0.31);
    root.add(s);
  };
  machine(-4.6, '#3a86ff', 'LLENADO', 1.4);
  machine(-3.0, '#8338ec', 'TAPONADO', 1.1);
  machine(-1.4, '#fb8500', 'ETIQUETADO', 1.0);
  root.add(mesh(cyl(0.35, 0.35, 0.8, 18), mat('#90e0ef', { metal: 0.4, rough: 0.2 }), -4.6, beltY + 2.2, -0.55));
  const nozzle = mesh(cyl(0.03, 0.015, 0.2, 10), C.chrome, -4.6, beltY + 0.3, 0, false);
  root.add(nozzle);
  // Estación de inspección: arco con lámpara y pantalla blanca detrás.
  const stationX = 0.6;
  root.add(mesh(box(0.06, 1.2, 0.06), frame, stationX - 0.45, beltY + 0.6, -0.35));
  root.add(mesh(box(0.06, 1.2, 0.06), frame, stationX + 0.45, beltY + 0.6, -0.35));
  root.add(mesh(box(0.96, 0.06, 0.06), frame, stationX, beltY + 1.2, -0.35));
  root.add(mesh(new THREE.PlaneGeometry(0.8, 0.8), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.5 }), stationX, beltY + 0.45, -0.33, false));
  root.add(mesh(rbox(0.5, 0.06, 0.12, 0.02), mat('#fff3c4', { emissive: '#fff3c4', emissiveIntensity: 1.2 }), stationX, beltY + 1.14, -0.25, false));
  const ins = textPlane(signTex('INSPECCIÓN', '#06d6a0', '#073b4c', 512, 110), 0.8, 0.17, 0.3);
  ins.position.set(stationX, beltY + 1.36, -0.33);
  root.add(ins);
  // Tarima de rechazo (roja) y cajas de empaque.
  root.add(mesh(rbox(0.9, 0.12, 0.7, 0.02), mat('#d62828'), stationX + 0.2, 0.06, 1.0));
  const rej = textPlane(signTex('RECHAZO', '#d62828', '#ffffff', 512, 110), 0.6, 0.13);
  rej.position.set(stationX + 0.2, 0.14, 1.36);
  root.add(rej);
  for (let i = 0; i < 3; i++) root.add(mesh(rbox(0.5, 0.35, 0.4, 0.02), mat('#c9a26b', { rough: 0.8 }), 4.4 + i * 0.55, 0.175, 0.75));
  // Torre de señales.
  root.add(mesh(cyl(0.02, 0.02, 0.5, 6), frame, 6.0, beltY + 0.25, -0.3));
  const green = new THREE.MeshStandardMaterial({ color: '#06d6a0', emissive: new THREE.Color('#06d6a0'), emissiveIntensity: 0.1 });
  const red = new THREE.MeshStandardMaterial({ color: '#d62828', emissive: new THREE.Color('#d62828'), emissiveIntensity: 1 });
  root.add(new THREE.Mesh(cyl(0.05, 0.05, 0.1, 12), green).translateX(6).translateY(beltY + 0.55).translateZ(-0.3));
  root.add(new THREE.Mesh(cyl(0.05, 0.05, 0.1, 12), red).translateX(6).translateY(beltY + 0.66).translateZ(-0.3));
  // Paro de emergencia.
  root.add(mesh(rbox(0.12, 0.12, 0.08, 0.02), mat('#ffd166'), stationX + 0.75, beltY + 0.15, 0.3));
  root.add(mesh(cyl(0.035, 0.035, 0.03, 12), mat('#d62828', { emissive: '#d62828', emissiveIntensity: 0.2 }), stationX + 0.75, beltY + 0.15, 0.35, false).rotateX(Math.PI / 2));
  return { root, stationX, beltY, green, red, rollers, nozzle };
}

export function bottleModel(): { root: THREE.Group; water: THREE.Mesh; cap: THREE.Mesh; label: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(mesh(lathe([[0, 0], [0.032, 0], [0.034, 0.02], [0.034, 0.15], [0.02, 0.19], [0.012, 0.21], [0.012, 0.225], [0, 0.225]], 14), mat('#cfe9ff', { transparent: true, opacity: 0.35, rough: 0.05 }), 0, 0, 0, false));
  const water = mesh(cyl(0.03, 0.03, 1, 12), mat('#48cae4', { transparent: true, opacity: 0.55, rough: 0.05 }), 0, 0.09, 0, false);
  water.scale.y = 0.17;
  root.add(water);
  const cap = mesh(cyl(0.014, 0.014, 0.02, 10), mat('#3a86ff'), 0, 0.235, 0, false);
  root.add(cap);
  const lt = paintTex('etiqueta', 128, 48, (c, w, h) => {
    c.fillStyle = '#06d6a0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.font = '900 26px system-ui, sans-serif';
    c.fillText('VITA', 36, 34);
  });
  const label = mesh(new THREE.CylinderGeometry(0.0355, 0.0355, 0.05, 14, 1, true), new THREE.MeshStandardMaterial({ map: lt, side: THREE.DoubleSide }), 0, 0.09, 0, false);
  root.add(label);
  return { root, water, cap, label };
}

export function ppeStation(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(1.0, 1.2, 0.3, 0.04), mat('#ffd166', { rough: 0.5 }), 0, 1.3, 0));
  g.add(mesh(rbox(1.04, 0.06, 0.34, 0.02), C.dark, 0, 0.7, 0));
  for (let i = 0; i < 3; i++) {
    const goggles = new THREE.Group();
    goggles.add(mesh(rbox(0.16, 0.06, 0.03, 0.02), mat('#cfe9ff', { transparent: true, opacity: 0.6, rough: 0.05 })));
    goggles.add(mesh(box(0.2, 0.012, 0.01), C.black, 0, 0, -0.01, false));
    goggles.position.set(-0.3 + i * 0.3, 1.55, 0.17);
    g.add(goggles);
  }
  for (let i = 0; i < 4; i++) g.add(mesh(capsule(0.012, 0.02, 3, 6), mat('#ff9f1c'), -0.3 + i * 0.2, 1.25, 0.17, false));
  for (let i = 0; i < 3; i++) {
    const cap = mesh(sphere(0.07, 10, 6), mat('#a2d2ff', { rough: 0.9 }), -0.3 + i * 0.3, 1.0, 0.13, false);
    cap.scale.set(1, 0.4, 1);
    g.add(cap);
  }
  const s = textPlane(signTex('EPP OBLIGATORIO', '#1d3557', '#ffd166', 640, 120), 0.9, 0.17, 0.2);
  s.position.set(0, 1.97, 0.16);
  g.add(s);
  g.add(rod(V(-0.45, 0, 0), V(-0.45, 0.7, 0), 0.025, C.dark));
  g.add(rod(V(0.45, 0, 0), V(0.45, 0.7, 0), 0.025, C.dark));
  return g;
}

/** Pizarrón con texto en varias líneas (diagramas y conceptos). */
export function textBoard(key: string, title: string, lines: string[], color = '#264653', w = 2.0, h = 1.2): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(w + 0.08, h + 0.08, 0.04, 0.02), mat('#adb5bd', { metal: 0.4 }), 0, 0, 0));
  const t = paintTex('board:' + key, 1024, Math.round((1024 * h) / w), (c, cw, ch) => {
    c.fillStyle = '#fdfdfd';
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = color;
    c.fillRect(0, 0, cw, 96);
    c.fillStyle = '#ffffff';
    c.font = '900 56px "Manrope", system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(title, cw / 2, 68);
    c.textAlign = 'left';
    c.fillStyle = '#1d3557';
    let size = 40;
    c.font = `700 ${size}px system-ui, sans-serif`;
    const maxW = cw - 80;
    const wrapped: string[] = [];
    for (const l of lines) {
      const words = l.split(' ');
      let cur = '';
      for (const wd of words) {
        const test = cur ? cur + ' ' + wd : wd;
        if (c.measureText(test).width > maxW && cur) {
          wrapped.push(cur);
          cur = '   ' + wd;
        } else cur = test;
      }
      wrapped.push(cur);
    }
    while (wrapped.length * size * 1.3 > ch - 130 && size > 20) size -= 2;
    c.font = `700 ${size}px system-ui, sans-serif`;
    wrapped.forEach((l, i) => c.fillText(l, 40, 150 + i * size * 1.3));
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
  p.position.z = 0.021;
  g.add(p);
  return g;
}

// ═══════════════════════════════ PRIMEROS AUXILIOS ═══════════════════════════════

export function manikinModel(): { root: THREE.Group; chest: THREE.Group } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.75, 0.04, 1.6, 0.02), mat('#3a86ff', { rough: 0.8 }), 0, 0.02, 0));
  const skin = mat('#f2c7a5', { rough: 0.55 });
  const chest = new THREE.Group();
  chest.position.set(0, 0.12, 0.05);
  chest.add(mesh(rbox(0.42, 0.16, 0.55, 0.07), skin));
  chest.add(mesh(rbox(0.36, 0.02, 0.4, 0.01), mat('#ff99c8', { rough: 0.6 }), 0, 0.08, 0.02, false));
  // Marca de colocación de manos.
  chest.add(mesh(new THREE.CircleGeometry(0.035, 16), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.2 }), 0, 0.092, 0.08, false).rotateX(-Math.PI / 2));
  root.add(chest);
  root.add(mesh(rbox(0.38, 0.12, 0.25, 0.05), skin, 0, 0.1, 0.42));
  root.add(mesh(cyl(0.05, 0.05, 0.08, 10), skin, 0, 0.11, -0.27).rotateX(Math.PI / 2));
  const head = mesh(sphere(0.11, 16, 12), skin, 0, 0.12, -0.4);
  head.scale.set(0.9, 0.85, 1.05);
  root.add(head);
  for (const s of [-1, 1]) {
    root.add(mesh(capsule(0.05, 0.3, 4, 8), skin, s * 0.27, 0.07, 0.05).rotateX(Math.PI / 2));
    root.add(mesh(capsule(0.065, 0.35, 4, 8), mat('#264653'), s * 0.11, 0.08, 0.78).rotateX(Math.PI / 2));
  }
  return { root, chest };
}

export function aedModel(): { root: THREE.Group; screen: THREE.MeshStandardMaterial; button: THREE.MeshStandardMaterial; pads: THREE.Group } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.28, 0.1, 0.24, 0.04), mat('#ffd60a', { rough: 0.4 }), 0, 0.05, 0));
  root.add(mesh(rbox(0.26, 0.02, 0.22, 0.02), mat('#06d6a0', { rough: 0.4 }), 0, 0.105, 0));
  root.add(mesh(torus(0.05, 0.012, 6, 14, Math.PI), C.dark, 0, 0.1, -0.11, false));
  const screen = new THREE.MeshStandardMaterial({ color: '#1b263b', emissive: new THREE.Color('#06d6a0'), emissiveIntensity: 0 });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.06), screen);
  sc.rotation.x = -Math.PI / 2;
  sc.position.set(-0.05, 0.117, 0.02);
  root.add(sc);
  const button = new THREE.MeshStandardMaterial({ color: '#fb5607', emissive: new THREE.Color('#fb5607'), emissiveIntensity: 0 });
  const bt = new THREE.Mesh(cyl(0.03, 0.03, 0.015, 16), button);
  bt.position.set(0.07, 0.118, 0.03);
  root.add(bt);
  root.add(mesh(new THREE.PlaneGeometry(0.1, 0.035), new THREE.MeshStandardMaterial({ map: signTex('DEA', '#06d6a0', '#ffffff', 256, 96) }), -0.05, 0.116, -0.06, false).rotateX(-Math.PI / 2));
  // Parches: se ubican sobre el pecho del maniquí (el DEA queda junto a su hombro derecho).
  const pads = new THREE.Group();
  const padM = mat('#f8f9fa', { rough: 0.6 });
  const p1 = mesh(rbox(0.1, 0.01, 0.12, 0.01), padM, -0.4, 0.15, -0.05, false);
  const p2 = mesh(rbox(0.1, 0.01, 0.12, 0.01), padM, -0.6, 0.15, 0.18, false);
  p2.rotation.y = 0.5;
  pads.add(p1, p2);
  pads.add(cable([V(-0.05, 0.1, 0.08), V(-0.2, 0.05, 0.1), V(-0.4, 0.15, -0.05)], 0.005, mat('#d62828'), 10));
  pads.add(cable([V(-0.04, 0.1, 0.1), V(-0.3, 0.04, 0.25), V(-0.6, 0.15, 0.18)], 0.005, mat('#1d3557'), 10));
  pads.visible = false;
  root.add(pads);
  return { root, screen, button, pads };
}

export function aedCabinetModel(): { root: THREE.Group; door: THREE.Group } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.5, 0.6, 0.22, 0.03), C.white, 0, 0, 0.11));
  root.add(mesh(box(0.44, 0.52, 0.01), mat('#e9ecef'), 0, 0, 0.012, false));
  const head = textPlane(signTex('DEA', '#06d6a0', '#ffffff', 256, 96), 0.3, 0.11, 0.4);
  head.position.set(0, 0.42, 0.05);
  root.add(head);
  root.add(mesh(rbox(0.5, 0.15, 0.05, 0.02), mat('#06d6a0'), 0, 0.42, 0.02));
  const door = new THREE.Group();
  door.position.set(-0.25, 0, 0.23);
  door.add(mesh(rbox(0.5, 0.6, 0.015, 0.02), mat('#cfe9ff', { transparent: true, opacity: 0.35, rough: 0.05 }), 0.25, 0, 0, false));
  door.add(mesh(rbox(0.03, 0.12, 0.03, 0.01), C.dark, 0.46, 0, 0.02, false));
  root.add(door);
  return { root, door };
}

export function cordModel(): { root: THREE.Group; sparks: THREE.Group; plug: THREE.Group; plugIn: THREE.Vector3; plugOut: THREE.Vector3 } {
  const root = new THREE.Group();
  const orange = mat('#ff9f1c', { rough: 0.5 });
  const plugIn = V(0.55, 0.3, -2.98);
  const plugOut = V(0.4, 0.03, -2.4);
  root.add(cable([V(-0.35, 0.02, 0.15), V(-0.05, 0.02, -0.1), V(0.2, 0.02, -0.8), V(0.5, 0.02, -1.8), V(0.45, 0.03, -2.4)], 0.012, orange, 40));
  // Tramo pelado con cobre expuesto.
  root.add(cable([V(-0.35, 0.02, 0.15), V(-0.45, 0.02, 0.22), V(-0.52, 0.02, 0.3)], 0.006, C.copper, 6));
  const plug = new THREE.Group();
  plug.add(mesh(rbox(0.05, 0.035, 0.07, 0.01), C.white));
  root.add(plug);
  root.add(cable([V(0.45, 0.03, -2.4), V(0.52, 0.12, -2.8), V(0.55, 0.28, -2.94)], 0.012, orange, 10));
  // Contacto de pared.
  root.add(mesh(rbox(0.08, 0.12, 0.015, 0.008), C.white, 0.55, 0.3, -3.0));
  const sparks = new THREE.Group();
  const sm = mat('#fff3b0', { emissive: '#ffd166', emissiveIntensity: 3 });
  for (let i = 0; i < 6; i++) sparks.add(mesh(box(0.008, 0.008, 0.03), sm, -0.52 + Math.cos(i) * 0.03, 0.05 + (i % 3) * 0.02, 0.3 + Math.sin(i) * 0.03, false));
  root.add(sparks);
  return { root, sparks, plug, plugIn, plugOut };
}

// ═══════════════════════════════ ELECTRÓNICA ═══════════════════════════════

export function breadboardModel(): THREE.Group {
  const g = new THREE.Group();
  const t = paintTex('protoboard', 512, 192, (c, w, h) => {
    c.fillStyle = '#f8f9fa';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e63946';
    c.fillRect(8, 8, w - 16, 3);
    c.fillStyle = '#3a86ff';
    c.fillRect(8, 26, w - 16, 3);
    c.fillStyle = '#e63946';
    c.fillRect(8, h - 11, w - 16, 3);
    c.fillStyle = '#3a86ff';
    c.fillRect(8, h - 29, w - 16, 3);
    c.fillStyle = '#495057';
    for (let x = 14; x < w - 8; x += 12) {
      for (let y = 40; y < h - 40; y += 12) if (Math.abs(y - h / 2) > 8) c.fillRect(x, y, 4, 4);
      c.fillRect(x, 15, 4, 4);
      c.fillRect(x, h - 22, 4, 4);
    }
    c.fillStyle = '#dee2e6';
    c.fillRect(0, h / 2 - 4, w, 8);
  });
  g.add(mesh(rbox(0.9, 0.03, 0.32, 0.01), mat('#ffffff', { rough: 0.6 }), 0, 0.015, 0.12));
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.3), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, 0.031, 0.12);
  g.add(top);
  // Diagrama del circuito en un atril.
  const d = paintTex('diagrama_led', 512, 256, (c, w, h) => {
    c.fillStyle = '#fffdf5';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#1d3557';
    c.lineWidth = 6;
    c.strokeRect(60, 50, w - 120, h - 100);
    c.fillStyle = '#fffdf5';
    c.fillRect(30, 100, 60, 56);
    c.fillRect(170, 30, 70, 40);
    c.fillRect(300, 26, 90, 48);
    c.fillRect(w - 90, 100, 60, 56);
    c.fillStyle = '#1d3557';
    c.font = '800 24px system-ui, sans-serif';
    c.fillText('9V', 40, 136);
    c.fillText('S1', 186, 58);
    c.fillText('R', 330, 60);
    c.fillText('LED', w - 88, 136);
    c.font = '700 22px system-ui, sans-serif';
    c.fillText('R = (9 − 2) / 0.02 = 350 Ω', 120, h - 18);
  });
  const easel = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), new THREE.MeshStandardMaterial({ map: d, roughness: 0.7 }));
  easel.position.set(0, 0.14, -0.07);
  easel.rotation.x = -0.25;
  g.add(easel);
  g.add(mesh(rbox(0.38, 0.2, 0.01, 0.005), C.dark, 0, 0.14, -0.08));
  // Cables del circuito (decoración fija sobre el protoboard).
  g.add(cable([V(-0.42, 0.04, 0.0), V(-0.3, 0.07, -0.01), V(-0.18, 0.04, 0.0)], 0.004, mat('#e63946'), 8));
  g.add(cable([V(-0.18, 0.04, 0.0), V(-0.05, 0.07, -0.01), V(0.05, 0.04, 0.0)], 0.004, mat('#e63946'), 8));
  g.add(cable([V(0.34, 0.04, 0.0), V(0.0, 0.08, 0.24), V(-0.42, 0.04, 0.02)], 0.004, C.black, 12));
  return g;
}

const BAND: Record<string, string> = {
  negro: '#111111',
  café: '#7f4f24',
  rojo: '#d62828',
  naranja: '#fb8500',
  amarillo: '#ffd60a',
  verde: '#2d6a4f',
  azul: '#3a86ff',
  violeta: '#8338ec',
  gris: '#8d99ae',
  blanco: '#ffffff',
};

export function resistorModel(bands: string[]): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(capsule(0.012, 0.035, 4, 10), mat('#e9d8a6', { rough: 0.5 }), 0, 0.014, 0).rotateZ(Math.PI / 2));
  bands.forEach((b, i) => g.add(mesh(cyl(0.0125, 0.0125, 0.005, 10), mat(BAND[b] ?? '#999999'), -0.012 + i * 0.01, 0.014, 0, false).rotateZ(Math.PI / 2)));
  g.add(mesh(cyl(0.0125, 0.0125, 0.005, 10), mat('#c9a227', { metal: 0.6 }), 0.022, 0.014, 0, false).rotateZ(Math.PI / 2));
  g.add(rod(V(-0.06, 0.004, 0), V(-0.025, 0.014, 0), 0.0015, C.steel, 4));
  g.add(rod(V(0.025, 0.014, 0), V(0.06, 0.004, 0), 0.0015, C.steel, 4));
  return g;
}

export function ledModel(): { root: THREE.Group; dome: THREE.MeshStandardMaterial; light: THREE.PointLight } {
  const root = new THREE.Group();
  const dome = new THREE.MeshStandardMaterial({ color: '#ff4d6d', emissive: new THREE.Color('#ff0a54'), emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.9 });
  root.add(new THREE.Mesh(cyl(0.0085, 0.0085, 0.014, 12), dome).translateY(0.032));
  root.add(new THREE.Mesh(new THREE.SphereGeometry(0.0085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dome).translateY(0.039));
  root.add(mesh(cyl(0.0098, 0.0098, 0.003, 12), dome, 0, 0.025, 0, false));
  root.add(rod(V(-0.003, 0, 0), V(-0.003, 0.025, 0), 0.0012, C.steel, 4));
  root.add(rod(V(0.003, 0.004, 0), V(0.003, 0.025, 0), 0.0012, C.steel, 4));
  const light = new THREE.PointLight('#ff4d6d', 0, 1.2, 2);
  light.position.y = 0.06;
  root.add(light);
  return { root, dome, light };
}

export function battery9vModel(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(0.026, 0.048, 0.017, 0.004), mat('#1d3557', { rough: 0.4 }), 0, 0.024, 0));
  g.add(mesh(rbox(0.027, 0.014, 0.018, 0.004), mat('#ffd60a'), 0, 0.04, 0, false));
  g.add(mesh(cyl(0.004, 0.004, 0.005, 8), C.steel, -0.006, 0.05, 0, false));
  g.add(mesh(cyl(0.004, 0.004, 0.005, 6), C.steel, 0.006, 0.05, 0, false));
  g.scale.setScalar(1.6);
  return g;
}

export function multimeterModel(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(0.09, 0.03, 0.16, 0.012), mat('#ffd60a', { rough: 0.45 }), 0, 0.015, 0));
  g.add(mesh(new THREE.PlaneGeometry(0.07, 0.035), mat('#a8dadc', { emissive: '#a8dadc', emissiveIntensity: 0.25 }), 0, 0.031, -0.045, false).rotateX(-Math.PI / 2));
  g.add(mesh(cyl(0.022, 0.022, 0.01, 16), C.dark, 0, 0.032, 0.02, false));
  g.add(cable([V(-0.02, 0.03, 0.07), V(-0.06, 0.02, 0.12), V(-0.1, 0.01, 0.1)], 0.003, mat('#d62828'), 8));
  g.add(cable([V(0.02, 0.03, 0.07), V(0.05, 0.02, 0.13), V(0.1, 0.01, 0.11)], 0.003, C.black, 8));
  return g;
}

export function slideSwitchModel(): { root: THREE.Group; knob: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.04, 0.014, 0.018, 0.004), C.black, 0, 0.007, 0));
  const knob = mesh(rbox(0.01, 0.01, 0.01, 0.003), mat('#ffffff'), -0.008, 0.018, 0, false);
  root.add(knob);
  return { root, knob };
}

export function partsTrayModel(): { root: THREE.Group; slots: THREE.Vector3[] } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.5, 0.03, 0.3, 0.01), mat('#3a86ff', { rough: 0.5 }), 0, 0.015, 0));
  for (let i = 1; i < 4; i++) root.add(mesh(box(0.006, 0.03, 0.28), mat('#3a86ff'), -0.25 + i * 0.125, 0.03, 0, false));
  const slots: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) slots.push(V(-0.19 + (i % 4) * 0.125, 0.032, -0.06 + Math.floor(i / 4) * 0.12));
  return { root, slots };
}

/** Banco de electrónica con tapete antiestático, tablero perforado y lámpara. */
export function labBench(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(3.4, 0.06, 0.9, 0.02), mat('#e9ecef', { rough: 0.5 }), 0, 0.89, 0));
  g.add(mesh(box(2.8, 0.004, 0.6), mat('#1d6fa5', { rough: 0.8 }), 0, 0.922, 0.05, false));
  for (const x of [-1.6, 1.6]) g.add(mesh(rbox(0.08, 0.86, 0.8, 0.02), C.dark, x, 0.43, 0));
  g.add(mesh(rbox(3.2, 0.9, 0.03, 0.01), mat('#f4a261', { rough: 0.8 }), 0, 1.5, -0.42));
  for (let i = 0; i < 7; i++) g.add(mesh(torus(0.04, 0.006, 4, 12), C.dark, -1.2 + i * 0.4, 1.6, -0.39, false));
  g.add(rod(V(1.3, 0.92, -0.25), V(1.3, 1.4, -0.2), 0.012, C.dark));
  g.add(rod(V(1.3, 1.4, -0.2), V(1.0, 1.45, 0.05), 0.012, C.dark));
  g.add(mesh(new THREE.ConeGeometry(0.1, 0.12, 14, 1, true), mat('#e63946', { side: THREE.DoubleSide }), 1.0, 1.4, 0.05, false));
  return g;
}

// ═══════════════════════════════ NEGOCIOS ═══════════════════════════════

export function officeDesk(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat('#a47148', { rough: 0.6 });
  g.add(mesh(rbox(1.8, 0.06, 0.8, 0.02), wood, 0, 0.75, 0));
  g.add(mesh(rbox(0.05, 0.72, 0.75, 0.01), wood, -0.85, 0.36, 0));
  g.add(mesh(rbox(0.5, 0.72, 0.75, 0.02), wood, 0.62, 0.36, 0));
  g.add(mesh(rbox(0.7, 0.42, 0.04, 0.02), C.dark, 0.35, 1.05, -0.25));
  g.add(mesh(new THREE.PlaneGeometry(0.64, 0.36), mat('#bde0fe', { emissive: '#3a86ff', emissiveIntensity: 0.35 }), 0.35, 1.05, -0.228, false));
  g.add(rod(V(0.35, 0.78, -0.27), V(0.35, 0.85, -0.27), 0.02, C.dark));
  g.add(mesh(rbox(0.45, 0.02, 0.15, 0.008), C.dark, 0.35, 0.79, 0.05));
  // Calculadora, libro de ingresos y portalápices.
  g.add(mesh(rbox(0.1, 0.02, 0.15, 0.01), mat('#3d405b'), 0.75, 0.79, 0.15));
  g.add(mesh(rbox(0.26, 0.035, 0.34, 0.01), mat('#2a9d8f'), -0.6, 0.8, 0.1));
  g.add(mesh(cyl(0.04, 0.04, 0.1, 12), mat('#e76f51'), -0.78, 0.83, -0.25));
  for (let i = 0; i < 3; i++) g.add(rod(V(-0.79 + i * 0.01, 0.85, -0.25), V(-0.79 + i * 0.012, 0.95, -0.24), 0.004, mat(['#ffd166', '#3a86ff', '#e63946'][i])));
  return g;
}

export function paperSheet(key: string, title: string): THREE.Group {
  const g = new THREE.Group();
  const t = paintTex('hoja:' + key, 256, 330, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#264653';
    c.font = '900 22px system-ui, sans-serif';
    c.fillText(title, 16, 34);
    c.fillStyle = '#adb5bd';
    for (let y = 60; y < h - 20; y += 22) c.fillRect(16, y, w - 32 - ((y * 7) % 60), 4);
    c.fillStyle = '#e63946';
    c.fillRect(16, h - 40, 90, 6);
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.27), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
  p.rotation.x = -Math.PI / 2;
  p.position.y = 0.002;
  g.add(p);
  return g;
}

export function officeChair(color = '#264653'): THREE.Group {
  const g = new THREE.Group();
  const m = mat(color, { rough: 0.6 });
  g.add(mesh(rbox(0.48, 0.08, 0.46, 0.04), m, 0, 0.48, 0));
  g.add(mesh(rbox(0.46, 0.5, 0.07, 0.04), m, 0, 0.78, 0.22));
  g.add(rod(V(0, 0.08, 0), V(0, 0.44, 0), 0.03, C.dark));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(rod(V(0, 0.08, 0), V(Math.cos(a) * 0.28, 0.04, Math.sin(a) * 0.28), 0.015, C.dark));
    g.add(mesh(sphere(0.03, 8, 6), C.black, Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28, false));
  }
  return g;
}
