import * as THREE from 'three';
import { box, cyl, lathe, mesh, rbox, sphere } from '../art/geo';
import { glowMat, mat, PAL } from '../art/materials';
import { bakeTree } from '../art/bake';

export interface CarParts {
  root: THREE.Group;
  body: THREE.Group;
  wheels: Record<'fl' | 'fr' | 'rl' | 'rr', THREE.Group>;
  hubs: Record<'fl' | 'fr' | 'rl' | 'rr', THREE.Group>;
  trunkLid: THREE.Group;
  hazards: THREE.Mesh[];
  headlights: THREE.Mesh[];
}

/** Geometría de rueda estilizada (llanta + rin de 5 rayos). */
export function buildWheel(radius = 0.31, width = 0.2, flat = false): THREE.Group {
  const g = new THREE.Group();
  const rubber = mat(PAL.rubber, { rough: 0.9 });
  const rim = mat('#d6dde6', { rough: 0.25, metal: 0.6 });
  // Nota: la vista de la rueda desmontable usa este mismo constructor.
  const tireProfile: [number, number][] = [
    [radius * 0.62, -width / 2],
    [radius * 0.9, -width / 2 - 0.005],
    [radius * 0.99, -width * 0.38],
    [radius, 0],
    [radius * 0.99, width * 0.38],
    [radius * 0.9, width / 2 + 0.005],
    [radius * 0.62, width / 2],
  ];
  const tire = mesh(lathe(tireProfile, 18), rubber);
  tire.rotation.z = Math.PI / 2;
  if (flat) {
    tire.scale.set(1, 1, 1);
    tire.geometry = tire.geometry.clone();
    const pos = tire.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      // Aplana la parte inferior (y local de la llanta antes de rotar = eje radial en x/z).
      const x = pos.getX(i);
      if (x < -radius * 0.7) pos.setX(i, -radius * 0.7 + (x + radius * 0.7) * 0.25);
    }
    tire.geometry.computeVertexNormals();
  }
  g.add(tire);
  // Dibujo de la llanta (bloques).
  const treadM = mat('#1f2126', { rough: 1 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const blk = mesh(box(width * 0.78, 0.02, 0.07), treadM, 0, Math.sin(a) * radius * 0.99, Math.cos(a) * radius * 0.99, false);
    blk.rotation.x = -a;
    if (flat && Math.sin(a) < -0.7) continue;
    g.add(blk);
  }
  const disc = mesh(cyl(radius * 0.62, radius * 0.62, width * 0.7, 16), rim);
  disc.rotation.z = Math.PI / 2;
  g.add(disc);
  const spokeM = mat('#aeb8c4', { rough: 0.3, metal: 0.6 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const sp = mesh(box(0.03, radius * 0.5, 0.06), spokeM, width * 0.37, Math.sin(a) * radius * 0.3, Math.cos(a) * radius * 0.3, false);
    sp.rotation.x = -a;
    g.add(sp);
  }
  const cap = mesh(sphere(0.045, 12, 8), mat('#ff7a3d', { rough: 0.4 }), width * 0.38, 0, 0, false);
  cap.scale.x = 0.5;
  g.add(cap);
  return g;
}

/** Auto compacto estilizado (hatchback). Mira hacia -Z. */
export function buildCar(color = '#ff7a3d', opts: { taxi?: boolean; training?: boolean } = {}): CarParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paint = mat(color, { rough: 0.32, metal: 0.15 });
  const dark = mat('#222831', { rough: 0.6 });
  const glass = mat('#1d3557', { rough: 0.1, metal: 0.4 });
  const trim = mat('#e9ecef', { rough: 0.3, metal: 0.5 });

  // Carrocería inferior y cabina con bordes muy redondeados.
  const lower = mesh(rbox(1.46, 0.55, 3.7, 0.22, 3), paint, 0, 0.62, 0);
  body.add(lower);
  const cabin = mesh(rbox(1.38, 0.55, 2.1, 0.25, 3), paint, 0, 1.12, 0.35);
  body.add(cabin);
  // Ventanas (insertadas ligeramente).
  const ws = mesh(rbox(1.26, 0.42, 0.06, 0.05), glass, 0, 1.13, -0.71);
  ws.rotation.x = -0.5;
  body.add(ws);
  for (const s of [-1, 1]) {
    body.add(mesh(rbox(0.05, 0.36, 1.75, 0.04), glass, s * 0.69, 1.16, 0.35));
    // Espejos.
    const mirror = mesh(rbox(0.16, 0.1, 0.08, 0.03), paint, s * 0.82, 0.98, -0.45);
    body.add(mirror);
    // Manijas.
    body.add(mesh(rbox(0.02, 0.04, 0.16, 0.01), trim, s * 0.735, 0.82, 0.2, false));
    // Faros.
  }
  const head = glowMat('#fff6d8', 0.2);
  const tail = glowMat('#ff3b3b', 0.35);
  const amber = glowMat('#ffb703', 0.0);
  const headlights: THREE.Mesh[] = [];
  const hazards: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const hl = mesh(rbox(0.32, 0.14, 0.06, 0.05), head, s * 0.48, 0.72, -1.84, false);
    body.add(hl);
    headlights.push(hl);
    body.add(mesh(rbox(0.3, 0.12, 0.06, 0.04), tail, s * 0.5, 0.78, 1.84, false));
    const hz = mesh(rbox(0.12, 0.08, 0.05, 0.03), amber.clone(), s * 0.71, 0.72, -1.8, false);
    body.add(hz);
    hazards.push(hz);
    const hz2 = mesh(rbox(0.1, 0.08, 0.05, 0.03), amber.clone(), s * 0.71, 0.78, 1.82, false);
    body.add(hz2);
    hazards.push(hz2);
  }
  // Defensas y parrilla.
  body.add(mesh(rbox(1.56, 0.22, 0.22, 0.1), dark, 0, 0.45, -1.82));
  body.add(mesh(rbox(1.56, 0.22, 0.22, 0.1), dark, 0, 0.45, 1.82));
  body.add(mesh(rbox(0.9, 0.12, 0.05, 0.04), dark, 0, 0.66, -1.86, false));
  // Estribos (zona de puntos de elevación).
  for (const s of [-1, 1]) body.add(mesh(rbox(0.08, 0.12, 1.6, 0.04), dark, s * 0.72, 0.36, 0));
  // Placa.
  body.add(mesh(rbox(0.5, 0.14, 0.03, 0.02), mat('#f1f1f1'), 0, 0.5, 1.95, false));

  if (opts.taxi) {
    body.add(mesh(rbox(0.5, 0.16, 0.25, 0.06), glowMat('#fff3b0', 0.4), 0, 1.47, 0.3, false));
  }
  if (opts.training) {
    // Franja didáctica VITA.
    for (const s of [-1, 1]) body.add(mesh(rbox(0.02, 0.1, 1.4, 0.02), mat('#264653'), s * 0.735, 0.68, 0, false));
  }

  // Cajuela (portón trasero con bisagra arriba).
  // Portón trasero (hatchback): bisagra al final del techo, cae en diagonal hasta la defensa.
  const trunkLid = new THREE.Group();
  trunkLid.position.set(0, 1.36, 1.36);
  body.add(trunkLid);
  const hatch = new THREE.Group();
  hatch.rotation.x = 0.8;
  trunkLid.add(hatch);
  hatch.add(mesh(rbox(1.42, 0.06, 0.7, 0.03), paint, 0, 0, 0.33));
  hatch.add(mesh(rbox(1.2, 0.03, 0.42, 0.02), glass, 0, 0.03, 0.27));

  // Pasos de rueda oscuros y ruedas.
  const wheels = {} as CarParts['wheels'];
  const hubs = {} as CarParts['hubs'];
  const pos: Record<'fl' | 'fr' | 'rl' | 'rr', [number, number]> = { fl: [-0.76, -1.25], fr: [0.76, -1.25], rl: [-0.76, 1.25], rr: [0.76, 1.25] };
  for (const k of Object.keys(pos) as (keyof typeof pos)[]) {
    const [x, z] = pos[k];
    // Salpicadera (guardafango) sobre la rueda y hueco oscuro detrás: la rueda queda a la vista.
    const well = mesh(cyl(0.37, 0.37, 0.2, 16), dark, x * 0.86, 0.34, z, false);
    well.rotation.z = Math.PI / 2;
    body.add(well);
    const fender = mesh(rbox(0.24, 0.16, 0.98, 0.07), paint, x * 1.0, 0.76, z);
    body.add(fender);
    const hub = new THREE.Group();
    hub.position.set(x, 0.31, z);
    if (x < 0) hub.rotation.y = Math.PI;
    root.add(hub);
    hubs[k] = hub;
    const w = buildWheel();
    hub.add(w);
    wheels[k] = w;
  }
  bakeTree(root);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { root, body, wheels, hubs, trunkLid, hazards, headlights };
}

/** Camión de contenedores / furgoneta de reparto (tráfico). */
export function buildVan(color: string): THREE.Group {
  const g = new THREE.Group();
  const paint = mat(color, { rough: 0.35 });
  g.add(mesh(rbox(1.9, 1.7, 4.6, 0.2, 3), paint, 0, 1.25, 0.2));
  g.add(mesh(rbox(1.7, 0.5, 0.06, 0.05), mat('#1d3557', { rough: 0.1, metal: 0.4 }), 0, 1.6, -2.12));
  for (const [x, z] of [
    [-0.85, -1.4],
    [0.85, -1.4],
    [-0.85, 1.5],
    [0.85, 1.5],
  ]) {
    const w = buildWheel(0.36, 0.24);
    w.position.set(x, 0.36, z);
    if (x < 0) w.rotation.y = Math.PI;
    g.add(w);
  }
  bakeTree(g);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

/** Bicicleta estilizada (rueda trasera desmontable vía grupo). */
export function buildBike(color = '#06d6a0'): { root: THREE.Group; rearWheel: THREE.Group; frontWheel: THREE.Group } {
  const root = new THREE.Group();
  const frame = mat(color, { rough: 0.3, metal: 0.3 });
  const black = mat('#222', { rough: 0.6 });
  const mkWheel = () => {
    const w = new THREE.Group();
    const tire = mesh(new THREE.TorusGeometry(0.33, 0.035, 10, 32), black);
    tire.rotation.y = Math.PI / 2;
    w.add(tire);
    const rimM = mat('#cfd8dc', { metal: 0.7, rough: 0.3 });
    const rim = mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 32), rimM);
    rim.rotation.y = Math.PI / 2;
    w.add(rim);
    for (let i = 0; i < 12; i++) {
      const sp = mesh(cyl(0.003, 0.003, 0.6, 4), rimM, 0, 0, 0, false);
      sp.rotation.x = (i / 12) * Math.PI;
      w.add(sp);
    }
    w.add(mesh(cyl(0.03, 0.03, 0.1, 10), rimM, 0, 0, 0, false).rotateZ(Math.PI / 2));
    return w;
  };
  const rearWheel = mkWheel();
  rearWheel.position.set(0, 0.37, 0.52);
  const frontWheel = mkWheel();
  frontWheel.position.set(0, 0.37, -0.52);
  root.add(rearWheel, frontWheel);
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r = 0.022, m: THREE.Material = frame) => {
    const len = a.distanceTo(b);
    const c = mesh(cyl(r, r, len, 8), m);
    c.position.copy(a).add(b).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    root.add(c);
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  tube(V(0, 0.37, 0.52), V(0, 0.42, 0.05));
  tube(V(0, 0.42, 0.05), V(0, 0.78, 0.2));
  tube(V(0, 0.78, 0.2), V(0, 0.37, 0.52));
  tube(V(0, 0.42, 0.05), V(0, 0.82, -0.38));
  tube(V(0, 0.78, 0.2), V(0, 0.82, -0.38));
  tube(V(0, 0.82, -0.38), V(0, 0.37, -0.52), 0.02);
  tube(V(0, 0.82, -0.38), V(0, 1.0, -0.42), 0.02);
  tube(V(-0.25, 1.0, -0.42), V(0.25, 1.0, -0.42), 0.016, black);
  root.add(mesh(rbox(0.12, 0.05, 0.26, 0.025), black, 0, 0.88, 0.24));
  tube(V(0, 0.78, 0.2), V(0, 0.86, 0.24), 0.015, black);
  return { root, rearWheel, frontWheel };
}
