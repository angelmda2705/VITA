import * as THREE from 'three';
import { box, cyl, lathe, mesh, rbox, sphere, torus } from '../art/geo';
import { glowMat, mat } from '../art/materials';

export const KCOL = {
  cabinet: '#4ecdc4',
  cabinetDark: '#2a9d8f',
  counter: '#f1e9da',
  steel: '#c9d1d9',
  handle: '#2b2d42',
};

/** Mueble bajo con cubierta. */
export function baseCabinet(w: number, color = KCOL.cabinet): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(w, 0.86, 0.6, 0.02), mat(color, { rough: 0.55 }), 0, 0.43, 0));
  g.add(mesh(rbox(w + 0.02, 0.06, 0.66, 0.015), mat(KCOL.counter, { rough: 0.35 }), 0, 0.89, 0.02));
  g.add(mesh(box(w, 0.1, 0.5), mat('#1d1d1d'), 0, 0.05, -0.02));
  return g;
}

export function cabinetDoor(w: number, h: number, color = KCOL.cabinetDark): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(w, h, 0.03, 0.012), mat(color, { rough: 0.5 }), w / 2, 0, 0));
  g.add(mesh(rbox(0.02, 0.14, 0.03, 0.008), mat(KCOL.handle, { metal: 0.6 }), w - 0.06, 0, 0.03));
  return g;
}

export function drawerFront(w: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(w, 0.16, 0.03, 0.012), mat(KCOL.cabinetDark, { rough: 0.5 }), 0, 0, 0));
  g.add(mesh(rbox(0.22, 0.02, 0.03, 0.008), mat(KCOL.handle, { metal: 0.6 }), 0, 0.02, 0.03));
  // Caja del cajón (visible al abrir).
  g.add(mesh(box(w - 0.06, 0.12, 0.45), mat('#f8f9fa'), 0, -0.01, -0.24));
  return g;
}

export function sinkUnit(): THREE.Group {
  const g = baseCabinet(1.2);
  const steel = mat(KCOL.steel, { metal: 0.8, rough: 0.25 });
  g.add(mesh(rbox(0.7, 0.04, 0.46, 0.02), steel, 0, 0.9, 0.02));
  g.add(mesh(box(0.6, 0.02, 0.38), mat('#8d99ae', { metal: 0.7, rough: 0.3 }), 0, 0.73, 0.02));
  for (const [x, z, w, d] of [
    [0, 0.21, 0.62, 0.02],
    [0, -0.17, 0.62, 0.02],
    [0.3, 0.02, 0.02, 0.38],
    [-0.3, 0.02, 0.02, 0.38],
  ])
    g.add(mesh(box(w, 0.18, d), steel, x, 0.82, z));
  const faucet = mesh(torus(0.12, 0.018, 8, 16, Math.PI), steel, 0, 1.05, -0.2);
  faucet.rotation.y = Math.PI / 2;
  g.add(faucet);
  g.add(mesh(cyl(0.022, 0.03, 0.15, 10), steel, 0, 0.98, -0.2));
  // Jabón.
  g.add(mesh(rbox(0.07, 0.14, 0.07, 0.02), mat('#ff99c8', { rough: 0.3 }), 0.45, 0.99, -0.15));
  return g;
}

export function stoveUnit(): { root: THREE.Group; flames: THREE.Mesh[]; ovenDoor: THREE.Group; knobs: THREE.Mesh[] } {
  const root = new THREE.Group();
  const steel = mat('#dee2e6', { metal: 0.6, rough: 0.3 });
  root.add(mesh(rbox(0.76, 0.88, 0.62, 0.02), steel, 0, 0.44, 0));
  root.add(mesh(rbox(0.76, 0.03, 0.62, 0.01), mat('#2b2d42', { rough: 0.3 }), 0, 0.9, 0));
  const flames: THREE.Mesh[] = [];
  for (const [x, z] of [
    [-0.2, 0.17],
    [0.2, 0.17],
    [-0.2, -0.17],
    [0.2, -0.17],
  ]) {
    root.add(mesh(cyl(0.08, 0.09, 0.03, 16), mat('#111'), x, 0.925, z));
    for (let i = 0; i < 4; i++) {
      const bar = mesh(box(0.2, 0.015, 0.015), mat('#222'), x, 0.95, z, false);
      bar.rotation.y = (i * Math.PI) / 4;
      root.add(bar);
    }
    const fl = mesh(torus(0.065, 0.012, 6, 20), glowMat('#4cc9f0', 2.2), x, 0.94, z, false);
    fl.rotation.x = Math.PI / 2;
    fl.visible = false;
    root.add(fl);
    flames.push(fl);
  }
  const knobs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const k = mesh(cyl(0.025, 0.025, 0.03, 12), mat('#2b2d42'), -0.27 + i * 0.18, 0.82, 0.32, false);
    k.rotation.x = Math.PI / 2;
    root.add(k);
    knobs.push(k);
  }
  const ovenDoor = new THREE.Group();
  ovenDoor.position.set(0, 0.12, 0.32);
  root.add(ovenDoor);
  ovenDoor.add(mesh(rbox(0.7, 0.52, 0.03, 0.015), steel, 0, 0.26, 0));
  ovenDoor.add(mesh(box(0.5, 0.26, 0.01), mat('#111', { rough: 0.1, metal: 0.4 }), 0, 0.3, 0.02, false));
  ovenDoor.add(mesh(cyl(0.012, 0.012, 0.5, 8), mat('#adb5bd', { metal: 0.8 }), 0, 0.48, 0.05).rotateZ(Math.PI / 2));
  return { root, flames, ovenDoor, knobs };
}

export function fridge(): { root: THREE.Group; door: THREE.Group; shelves: THREE.Vector3[] } {
  const root = new THREE.Group();
  const body = mat('#e9ecef', { rough: 0.3, metal: 0.2 });
  root.add(mesh(rbox(0.85, 1.9, 0.75, 0.05), body, 0, 0.95, 0));
  root.add(mesh(box(0.75, 1.75, 0.02), mat('#f8f9fa', { emissive: '#ffffff', emissiveIntensity: 0.15 }), 0, 0.97, 0.36, false));
  for (const y of [0.55, 0.95, 1.35]) root.add(mesh(box(0.74, 0.015, 0.6), mat('#caf0f8', { transparent: true, opacity: 0.7, rough: 0.1 }), 0, y, 0.05, false));
  const door = new THREE.Group();
  door.position.set(-0.425, 0, 0.38);
  root.add(door);
  door.add(mesh(rbox(0.85, 1.88, 0.06, 0.04), body, 0.425, 0.95, 0));
  door.add(mesh(rbox(0.03, 0.5, 0.05, 0.015), mat('#adb5bd', { metal: 0.8 }), 0.78, 1.15, 0.05));
  door.add(mesh(rbox(0.7, 0.06, 0.08, 0.02), mat('#4ecdc4'), 0.42, 0.6, -0.06));
  const shelves = [new THREE.Vector3(-0.2, 0.58, 0.1), new THREE.Vector3(0.15, 0.58, 0.1), new THREE.Vector3(-0.2, 0.98, 0.1), new THREE.Vector3(0.12, 0.98, 0.05), new THREE.Vector3(-0.15, 1.38, 0.1), new THREE.Vector3(0.18, 1.38, 0.1)];
  return { root, door, shelves };
}

export function upperCabinet(w: number): { root: THREE.Group; door: THREE.Group } {
  const root = new THREE.Group();
  root.add(mesh(rbox(w, 0.7, 0.35, 0.02), mat('#f1faee'), 0, 0, 0));
  root.add(mesh(box(w - 0.06, 0.015, 0.3), mat('#dee2e6'), 0, 0, 0.0, false));
  const door = new THREE.Group();
  door.position.set(-w / 2, 0, 0.18);
  root.add(door);
  door.add(cabinetDoor(w, 0.68, '#ffd166'));
  return { root, door };
}

export function pan(): { root: THREE.Group; food: THREE.Group; oil: THREE.Mesh; veg: THREE.Mesh[]; egg: THREE.Mesh; smoke: THREE.Group } {
  const root = new THREE.Group();
  root.add(mesh(lathe([[0, 0], [0.12, 0], [0.135, 0.045], [0.13, 0.045], [0.115, 0.006], [0, 0.006]], 28), mat('#2b2d42', { rough: 0.35, metal: 0.3 })));
  const handle = mesh(rbox(0.22, 0.025, 0.035, 0.012), mat('#5c3d2e', { rough: 0.7 }), 0.24, 0.035, 0);
  root.add(handle);
  const food = new THREE.Group();
  root.add(food);
  const oil = mesh(cyl(0.11, 0.11, 0.003, 24), mat('#ffd166', { transparent: true, opacity: 0.55, rough: 0.05 }), 0, 0.009, 0, false);
  food.add(oil);
  const veg: THREE.Mesh[] = [];
  const cols = ['#e63946', '#f8f9fa', '#52b788'];
  for (let i = 0; i < 18; i++) {
    const v = mesh(box(0.018, 0.012, 0.018), mat(cols[i % 3], { rough: 0.6 }), Math.cos(i * 2.4) * 0.08 * Math.sqrt((i + 1) / 18), 0.014, Math.sin(i * 2.4) * 0.08 * Math.sqrt((i + 1) / 18), false);
    v.rotation.y = i;
    food.add(v);
    veg.push(v);
  }
  const egg = mesh(sphere(0.1, 16, 8), mat('#ffd60a', { rough: 0.7, flat: true }), 0, 0.012, 0, false);
  egg.scale.set(1, 0.18, 1);
  food.add(egg);
  const smoke = new THREE.Group();
  for (let i = 0; i < 4; i++) smoke.add(mesh(sphere(0.05, 8, 6), mat('#adb5bd', { transparent: true, opacity: 0.35, rough: 1 }), (i - 1.5) * 0.04, 0.1 + i * 0.05, 0, false));
  smoke.visible = false;
  root.add(smoke);
  return { root, food, oil, veg, egg, smoke };
}

export function bowl(): { root: THREE.Group; content: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(mesh(lathe([[0, 0], [0.05, 0], [0.1, 0.03], [0.12, 0.08], [0.115, 0.08], [0.095, 0.035], [0, 0.008]], 24), mat('#dee2e6', { metal: 0.7, rough: 0.25 })));
  const content = mesh(cyl(0.09, 0.07, 0.03, 20), mat('#ffd60a', { rough: 0.3 }), 0, 0.03, 0, false);
  content.visible = false;
  root.add(content);
  return { root, content };
}

export function plate(): { root: THREE.Group; dish: THREE.Group } {
  const root = new THREE.Group();
  root.add(mesh(lathe([[0, 0], [0.09, 0], [0.14, 0.015], [0.14, 0.02], [0.08, 0.01], [0, 0.01]], 28), mat('#ffffff', { rough: 0.25 })));
  root.add(mesh(torus(0.115, 0.004, 4, 28), mat('#3a86ff'), 0, 0.016, 0, false).rotateX(Math.PI / 2));
  const dish = new THREE.Group();
  dish.visible = false;
  root.add(dish);
  return { root, dish };
}

export function knife(): THREE.Group {
  const g = new THREE.Group();
  const blade = new THREE.Shape();
  blade.moveTo(0, 0);
  blade.lineTo(0.2, 0);
  blade.quadraticCurveTo(0.22, 0.035, 0.0, 0.045);
  blade.closePath();
  const bg = new THREE.ExtrudeGeometry(blade, { depth: 0.003, bevelEnabled: false });
  g.add(mesh(bg, mat('#e9ecef', { metal: 0.9, rough: 0.15 }), 0, 0, -0.0015));
  g.add(mesh(rbox(0.11, 0.026, 0.02, 0.008), mat('#2b2d42', { rough: 0.5 }), -0.06, 0.018, 0));
  return g;
}

export function spatula(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat('#c08552', { rough: 0.7 });
  g.add(mesh(cyl(0.008, 0.009, 0.24, 8), wood, 0, 0, 0).rotateZ(Math.PI / 2));
  g.add(mesh(rbox(0.07, 0.006, 0.05, 0.003), wood, 0.15, 0, 0));
  return g;
}

export function whisk(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.012, 0.012, 0.12, 8), mat('#2b2d42'), -0.06, 0, 0).rotateZ(Math.PI / 2));
  const wire = mat('#dee2e6', { metal: 0.9, rough: 0.2 });
  for (let i = 0; i < 4; i++) {
    const loop = mesh(new THREE.TorusGeometry(0.03, 0.0025, 4, 16), wire, 0.04, 0, 0, false);
    loop.scale.set(2, 1, 1);
    loop.rotation.x = (i / 4) * Math.PI;
    g.add(loop);
  }
  return g;
}

export function measureSpoon(): { root: THREE.Group; fill: THREE.Mesh } {
  const root = new THREE.Group();
  const m = mat('#ef476f', { rough: 0.4 });
  root.add(mesh(new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m, 0, 0.03, 0));
  root.add(mesh(rbox(0.12, 0.006, 0.018, 0.003), m, -0.08, 0.03, 0));
  const fill = mesh(cyl(0.028, 0.028, 0.004, 12), mat('#ffd166', { transparent: true, opacity: 0.8 }), 0, 0.025, 0, false);
  fill.visible = false;
  root.add(fill);
  return { root, fill };
}

export function sponge(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(0.1, 0.03, 0.065, 0.01), mat('#ffd166', { rough: 1 }), 0, 0.015, 0));
  g.add(mesh(rbox(0.1, 0.012, 0.065, 0.005), mat('#52b788', { rough: 1 }), 0, 0.036, 0));
  return g;
}

export function oilBottle(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [0.035, 0], [0.037, 0.02], [0.037, 0.16], [0.02, 0.2], [0.012, 0.23], [0.012, 0.25], [0, 0.25]], 18), mat('#ffd166', { transparent: true, opacity: 0.85, rough: 0.1 })));
  g.add(mesh(cyl(0.014, 0.014, 0.025, 10), mat('#e63946'), 0, 0.26, 0));
  g.add(mesh(cyl(0.0375, 0.0375, 0.06, 18), mat('#06d6a0'), 0, 0.09, 0, false));
  return g;
}

export function saltShaker(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [0.025, 0], [0.028, 0.08], [0.022, 0.1], [0, 0.1]], 14), mat('#f8f9fa', { transparent: true, opacity: 0.9, rough: 0.1 })));
  g.add(mesh(cyl(0.022, 0.024, 0.025, 14), mat('#adb5bd', { metal: 0.8 }), 0, 0.11, 0));
  return g;
}

export function egg(): THREE.Group {
  const g = new THREE.Group();
  const e = mesh(sphere(0.022, 14, 10), mat('#f6e0c2', { rough: 0.6 }), 0, 0.028, 0);
  e.scale.set(1, 1.3, 1);
  g.add(e);
  return g;
}

/** Verdura con estados de corte (entero → mitades → rodajas → picado). */
export function vegetable(kind: string): { root: THREE.Group; setCut: (n: number) => void } {
  const root = new THREE.Group();
  const color = kind === 'tomato' ? '#e63946' : kind === 'onion' ? '#f1e3f3' : '#40916c';
  const m = mat(color, { rough: 0.45 });
  const whole = new THREE.Group();
  if (kind === 'chile') {
    const c = mesh(new THREE.CapsuleGeometry(0.012, 0.06, 4, 8), m, 0, 0.014, 0);
    c.rotation.z = Math.PI / 2;
    whole.add(c);
    whole.add(mesh(cyl(0.003, 0.004, 0.02, 6), mat('#2d6a4f'), 0.045, 0.014, 0).rotateZ(Math.PI / 2));
  } else {
    const s = mesh(sphere(kind === 'tomato' ? 0.035 : 0.03, 16, 12), m, 0, 0.032, 0);
    s.scale.y = kind === 'tomato' ? 0.85 : 1;
    whole.add(s);
    if (kind === 'tomato') whole.add(mesh(cyl(0.012, 0.004, 0.01, 6), mat('#2d6a4f'), 0, 0.064, 0));
  }
  root.add(whole);
  const pieces = new THREE.Group();
  root.add(pieces);
  const setCut = (n: number) => {
    whole.visible = n === 0;
    pieces.clear();
    if (n === 0) return;
    const count = n === 1 ? 2 : n === 2 ? 5 : 14;
    const sz = n === 1 ? 0.03 : n === 2 ? 0.022 : 0.011;
    for (let i = 0; i < count; i++) {
      const p = mesh(box(sz * (n === 2 ? 1.6 : 1), sz * (n === 2 ? 0.35 : 1), sz), m, (i - count / 2) * sz * 1.25, sz / 2, n === 3 ? ((i * 37) % 7) * 0.006 - 0.018 : 0, false);
      pieces.add(p);
    }
  };
  return { root, setCut };
}

export function cuttingBoard(): { root: THREE.Group; stain: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(mesh(rbox(0.42, 0.02, 0.28, 0.01), mat('#e9f5db', { rough: 0.7 }), 0, 0.01, 0));
  const stain = mesh(box(0.18, 0.001, 0.12), mat('#c1121f', { transparent: true, opacity: 0.3 }), 0.02, 0.021, 0, false);
  stain.visible = false;
  root.add(stain);
  return { root, stain };
}

export function kitchenScale(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(0.2, 0.03, 0.2, 0.012), mat('#f8f9fa', { rough: 0.3 }), 0, 0.015, 0));
  g.add(mesh(cyl(0.08, 0.08, 0.005, 20), mat('#adb5bd', { metal: 0.8 }), 0, 0.033, 0));
  g.add(mesh(box(0.08, 0.02, 0.005), glowMat('#06d6a0', 0.6), 0, 0.016, 0.1, false));
  return g;
}

export function kitchenTimer(): { root: THREE.Group; top: THREE.Mesh } {
  const root = new THREE.Group();
  root.add(mesh(cyl(0.04, 0.042, 0.035, 18), mat('#ef476f', { rough: 0.4 }), 0, 0.018, 0));
  const top = mesh(cyl(0.036, 0.04, 0.03, 18), mat('#f8f9fa', { rough: 0.4 }), 0, 0.05, 0);
  root.add(top);
  return { root, top };
}

export function trashCan(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.2, 0.17, 0.55, 16), mat('#52b788', { rough: 0.5 }), 0, 0.275, 0));
  g.add(mesh(cyl(0.21, 0.21, 0.04, 16), mat('#2d6a4f'), 0, 0.57, 0));
  return g;
}

export function pot(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [0.1, 0], [0.105, 0.14], [0.1, 0.14], [0.095, 0.006], [0, 0.006]], 24), mat('#adb5bd', { metal: 0.8, rough: 0.25 })));
  for (const s of [-1, 1]) g.add(mesh(rbox(0.04, 0.015, 0.03, 0.006), mat('#2b2d42'), s * 0.125, 0.12, 0));
  return g;
}
