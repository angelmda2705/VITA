import * as THREE from 'three';
import { bakeTree } from '../art/bake';
import { box, cyl, lathe, mesh, rbox, sphere, torus } from '../art/geo';
import { glowMat, mat, PAL } from '../art/materials';
import { signTex } from '../art/textures';

/** Gato de tijera con altura animable (0..1). */
export function scissorJack(): { root: THREE.Group; setHeight: (t: number) => void } {
  const root = new THREE.Group();
  const yellow = mat('#ffb703', { rough: 0.45, metal: 0.3 });
  const steel = mat(PAL.metal, { rough: 0.35, metal: 0.7 });
  root.add(mesh(rbox(0.36, 0.05, 0.14, 0.02), yellow, 0, 0.025, 0));
  const saddle = mesh(rbox(0.18, 0.05, 0.12, 0.02), yellow);
  root.add(saddle);
  const arms: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = mesh(rbox(0.2, 0.025, 0.1, 0.01), yellow);
    root.add(a);
    arms.push(a);
  }
  const screw = mesh(cyl(0.012, 0.012, 0.42, 8), steel);
  screw.rotation.z = Math.PI / 2;
  root.add(screw);
  const eye = mesh(torus(0.025, 0.008, 6, 12), steel);
  root.add(eye);
  const setHeight = (t: number) => {
    const h = 0.1 + t * 0.22; // altura del centro de la tijera
    const top = 0.05 + h * 2 - 0.02;
    saddle.position.y = top + 0.02;
    const half = 0.1;
    const dy = h - 0.05;
    const ang = Math.atan2(dy, half);
    const len = Math.hypot(dy, half) * 1.0;
    const mid = 0.05 + dy;
    arms.forEach((a, i) => {
      const right = i % 2 === 0 ? 1 : -1;
      const upper = i < 2;
      a.scale.x = len / 0.2 * 1.05;
      a.position.set((right * half) / 2, upper ? mid + dy / 2 : 0.05 + dy / 2, 0);
      a.rotation.z = (upper ? -1 : 1) * right * ang;
    });
    screw.position.set(0, mid, 0);
    eye.position.set(0.23, mid, 0);
    eye.rotation.y = Math.PI / 2;
  };
  setHeight(0);
  return { root, setHeight };
}

export function crossWrench(): THREE.Group {
  const g = new THREE.Group();
  const steel = mat('#c0c7d1', { rough: 0.3, metal: 0.8 });
  for (const rot of [0, Math.PI / 2]) {
    const bar = mesh(cyl(0.012, 0.012, 0.6, 8), steel);
    bar.rotation.z = Math.PI / 2;
    bar.rotation.y = rot;
    g.add(bar);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const s = mesh(cyl(0.022 - i * 0.002, 0.022 - i * 0.002, 0.05, 6), steel, Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
    s.rotation.z = Math.PI / 2;
    s.rotation.y = -a;
    g.add(s);
  }
  return g;
}

export function tireGauge(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.045, 0.045, 0.03, 18), mat('#1d1d1d'), 0, 0, 0).rotateX(Math.PI / 2));
  g.add(mesh(cyl(0.038, 0.038, 0.032, 18), mat('#f8f9fa', { emissive: '#ffffff', emissiveIntensity: 0.1 }), 0, 0, 0.002).rotateX(Math.PI / 2));
  g.add(mesh(box(0.004, 0.03, 0.004), mat('#e63946'), 0, 0.01, 0.02, false));
  const hose = mesh(cyl(0.008, 0.008, 0.16, 6), mat('#1d1d1d'), 0, -0.1, 0);
  g.add(hose);
  g.add(mesh(cyl(0.012, 0.012, 0.04, 8), mat('#c0c7d1', { metal: 0.8 }), 0, -0.19, 0));
  return g;
}

export function wheelChock(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.13, 0);
  shape.lineTo(0.13, 0);
  shape.lineTo(-0.1, 0.14);
  shape.lineTo(-0.13, 0.14);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  geo.translate(0, 0, -0.09);
  g.add(mesh(geo, mat('#ff7a3d', { rough: 0.8 })));
  return g;
}

export function gloves(): THREE.Group {
  const g = new THREE.Group();
  const m = mat('#e9c46a', { rough: 0.95 });
  for (const s of [-1, 1]) {
    const palm = mesh(rbox(0.1, 0.03, 0.14, 0.015), m, s * 0.06, 0.015, 0);
    palm.rotation.y = s * 0.2;
    g.add(palm);
    for (let f = 0; f < 4; f++) g.add(mesh(capsuleGeo(), m, s * 0.06 + (f - 1.5) * 0.022, 0.015, 0.1).rotateX(Math.PI / 2));
  }
  return g;
}
function capsuleGeo() {
  return new THREE.CapsuleGeometry(0.01, 0.04, 3, 6);
}

export function lugNut(): THREE.Group {
  const g = new THREE.Group();
  const m = mat('#d0d6de', { rough: 0.25, metal: 0.85 });
  const hex = mesh(cyl(0.018, 0.018, 0.026, 6), m);
  hex.rotation.z = Math.PI / 2;
  g.add(hex);
  const cone = mesh(cyl(0.014, 0.019, 0.01, 12), m, -0.016, 0, 0);
  cone.rotation.z = Math.PI / 2;
  g.add(cone);
  return g;
}

/** Tablero perforado con siluetas de herramientas (método de sombras / 5S). */
export function toolRack(): { root: THREE.Group; anchors: THREE.Vector3[] } {
  const root = new THREE.Group();
  root.add(mesh(rbox(2.4, 1.5, 0.06, 0.03), mat('#e0c097', { rough: 0.9 }), 0, 0, 0));
  const holes = mat('#b9986f');
  for (let x = -1.1; x <= 1.1; x += 0.12) for (let y = -0.65; y <= 0.65; y += 0.12) root.add(mesh(cyl(0.008, 0.008, 0.01, 4), holes, x, y, 0.035, false).rotateX(Math.PI / 2));
  const sil = mat('#2b2d42');
  root.add(mesh(rbox(0.32, 0.22, 0.01, 0.04), sil, -0.7, 0.2, 0.035, false));
  root.add(mesh(cyl(0.08, 0.08, 0.01, 16), sil, 0, 0.25, 0.035, false).rotateX(Math.PI / 2));
  root.add(mesh(rbox(0.4, 0.3, 0.01, 0.05), sil, 0.65, 0.2, 0.035, false));
  const s = mesh(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshStandardMaterial({ map: signTex('CADA COSA EN SU LUGAR', '#264653'), roughness: 0.6 }), 0, -0.52, 0.04, false);
  root.add(s);
  bakeTree(root);
  return { root, anchors: [new THREE.Vector3(-0.7, 0.2, 0.12), new THREE.Vector3(0, 0.25, 0.1), new THREE.Vector3(0.65, 0.18, 0.12), new THREE.Vector3(0.3, -0.2, 0.1)] };
}

export function workbench(): THREE.Group {
  const g = new THREE.Group();
  const top = mat('#a47148', { rough: 0.7 });
  const red = mat('#d62828', { rough: 0.5, metal: 0.2 });
  g.add(mesh(rbox(2.4, 0.08, 0.8, 0.02), top, 0, 0.92, 0));
  g.add(mesh(rbox(0.7, 0.85, 0.7, 0.03), red, -0.8, 0.43, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(rbox(0.6, 0.02, 0.02, 0.01), mat('#adb5bd'), -0.8, 0.2 + i * 0.2, 0.36, false));
  g.add(mesh(box(0.06, 0.88, 0.06), mat('#495057'), 1.1, 0.44, 0.33));
  g.add(mesh(box(0.06, 0.88, 0.06), mat('#495057'), 1.1, 0.44, -0.33));
  // Tornillo de banco.
  g.add(mesh(rbox(0.25, 0.14, 0.2, 0.02), mat('#1d3557', { metal: 0.4 }), 0.9, 1.03, 0.25));
  return g;
}

export function tireStack(n = 4): THREE.Group {
  const g = new THREE.Group();
  const m = mat(PAL.rubber, { rough: 0.9 });
  for (let i = 0; i < n; i++) g.add(mesh(torus(0.28, 0.12, 10, 24), m, 0, 0.12 + i * 0.24, 0).rotateX(Math.PI / 2));
  return g;
}

export function oilDrum(color = '#1d3557'): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.3, 0.3, 0.9, 18), mat(color, { rough: 0.5, metal: 0.4 }), 0, 0.45, 0));
  for (const y of [0.25, 0.65]) g.add(mesh(torus(0.305, 0.015, 6, 20), mat(color), 0, y, 0, false).rotateX(Math.PI / 2));
  return g;
}

export function toolChest(): THREE.Group {
  const g = new THREE.Group();
  const red = mat('#e63946', { rough: 0.4, metal: 0.3 });
  g.add(mesh(rbox(0.9, 1.0, 0.5, 0.04), red, 0, 0.55, 0));
  for (let i = 0; i < 5; i++) g.add(mesh(rbox(0.8, 0.012, 0.012, 0.005), mat('#dee2e6', { metal: 0.8 }), 0, 0.25 + i * 0.17, 0.26, false));
  for (const [x, z] of [
    [-0.38, -0.2],
    [0.38, -0.2],
    [-0.38, 0.2],
    [0.38, 0.2],
  ])
    g.add(mesh(sphere(0.04, 8, 6), mat('#222'), x, 0.04, z));
  return g;
}

export function compressor(): THREE.Group {
  const g = new THREE.Group();
  const tank = mesh(cyl(0.25, 0.25, 0.9, 16), mat('#ff7a3d', { rough: 0.4, metal: 0.3 }), 0, 0.35, 0);
  tank.rotation.z = Math.PI / 2;
  g.add(tank);
  g.add(mesh(rbox(0.4, 0.3, 0.3, 0.05), mat('#2b2d42'), 0, 0.72, 0));
  g.add(mesh(cyl(0.06, 0.06, 0.02, 12), mat('#ffffff'), 0.2, 0.75, 0.16, false).rotateX(Math.PI / 2));
  return g;
}

/** Charola magnética para birlos. */
export function magTray(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [0.11, 0], [0.13, 0.03], [0.12, 0.03], [0.1, 0.008], [0, 0.008]], 20), mat('#adb5bd', { metal: 0.8, rough: 0.3 })));
  return g;
}

export function shopLamp(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(1.6, 0.08, 0.3, 0.03), mat('#495057'), 0, 0, 0));
  g.add(mesh(rbox(1.5, 0.03, 0.22, 0.01), glowMat('#fff6e0', 1.2), 0, -0.045, 0, false));
  return g;
}

export function bayMarker(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.05, 0.05, 1.6, 8), mat('#2b2d42'), 0, 0.8, 0));
  const panel = mesh(rbox(0.9, 0.6, 0.05, 0.03), mat('#ffd166'), 0, 1.75, 0);
  g.add(panel);
  const s = mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshStandardMaterial({ map: signTex('BAHÍA 1', '#264653', '#ffd166', 512, 320), roughness: 0.6 }), 0, 1.75, 0.03, false);
  g.add(s);
  return g;
}

export function poster(title: string, color = '#264653', star = true): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(1.6, 1.1, 0.03, 0.02), mat('#fdf6e3'), 0, 0, 0));
  g.add(mesh(new THREE.PlaneGeometry(1.5, 0.28), new THREE.MeshStandardMaterial({ map: signTex(title, color), roughness: 0.6 }), 0, 0.36, 0.02, false));
  if (!star) return g;
  // Diagrama de estrella de 5 puntos.
  const dot = mat('#e63946');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    g.add(mesh(sphere(0.045, 10, 8), dot, Math.cos(a) * 0.25, -0.12 - Math.sin(a) * 0.25, 0.03, false));
  }
  const lineM = mat('#264653');
  for (let i = 0; i < 5; i++) {
    const a1 = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const a2 = (((i + 2) % 5) / 5) * Math.PI * 2 - Math.PI / 2;
    const p1 = new THREE.Vector3(Math.cos(a1) * 0.25, -0.12 - Math.sin(a1) * 0.25, 0.025);
    const p2 = new THREE.Vector3(Math.cos(a2) * 0.25, -0.12 - Math.sin(a2) * 0.25, 0.025);
    const l = mesh(box(p1.distanceTo(p2), 0.012, 0.005), lineM, 0, 0, 0, false);
    l.position.copy(p1).add(p2).multiplyScalar(0.5);
    l.rotation.z = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    g.add(l);
  }
  return g;
}

/** Elevador de dos postes decorativo (bahía 2). */
export function twoPostLift(): THREE.Group {
  const g = new THREE.Group();
  const blue = mat('#1d4e89', { rough: 0.4, metal: 0.3 });
  for (const x of [-1.6, 1.6]) {
    g.add(mesh(rbox(0.35, 3.4, 0.35, 0.04), blue, x, 1.7, 0));
    g.add(mesh(rbox(0.6, 0.1, 0.6, 0.03), mat('#2b2d42'), x, 0.05, 0));
  }
  g.add(mesh(box(3.5, 0.15, 0.2), blue, 0, 3.35, 0));
  return g;
}
