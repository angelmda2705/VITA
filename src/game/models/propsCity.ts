import * as THREE from 'three';
import { box, cyl, mesh, rbox, sphere, torus } from '../art/geo';
import { glowMat, mat } from '../art/materials';
import { blobTex, signTex } from '../art/textures';

export function lampPost(): THREE.Group {
  const g = new THREE.Group();
  const iron = mat('#2b2d42', { rough: 0.4, metal: 0.4 });
  g.add(mesh(cyl(0.12, 0.16, 0.5, 10), iron, 0, 0.25, 0));
  g.add(mesh(cyl(0.06, 0.08, 4.6, 8), iron, 0, 2.7, 0));
  const arm = mesh(torus(0.5, 0.04, 6, 14, Math.PI / 2), iron, 0.5, 5.0, 0);
  arm.rotation.z = Math.PI / 2;
  g.add(arm);
  g.add(mesh(rbox(0.5, 0.18, 0.3, 0.08), iron, 1.0, 5.45, 0));
  const bulb = mesh(rbox(0.38, 0.06, 0.22, 0.03), glowMat('#ffd89a', 0.05), 1.0, 5.33, 0, false);
  g.add(bulb);
  return g;
}

/** Charco de luz en el piso (solo visible de noche). */
export function lightPool(radius = 4, color = '255,214,150'): THREE.Mesh {
  const m = new THREE.MeshBasicMaterial({ map: blobTex(color), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), m);
  p.rotation.x = -Math.PI / 2;
  p.renderOrder = 2;
  return p;
}

export function bench(color = '#e76f51'): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(color, { rough: 0.7 });
  const iron = mat('#2b2d42', { metal: 0.4, rough: 0.5 });
  for (let i = 0; i < 3; i++) g.add(mesh(rbox(1.8, 0.06, 0.14, 0.02), wood, 0, 0.46, -0.16 + i * 0.16));
  for (let i = 0; i < 2; i++) {
    const b = mesh(rbox(1.8, 0.06, 0.14, 0.02), wood, 0, 0.72 + i * 0.16, -0.27);
    b.rotation.x = -0.25;
    g.add(b);
  }
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.06, 0.46, 0.5), iron, s * 0.8, 0.23, 0));
    g.add(mesh(box(0.06, 0.5, 0.06), iron, s * 0.8, 0.7, -0.27));
  }
  return g;
}

export function trashBin(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.28, 0.24, 0.8, 14), mat('#2a9d8f'), 0, 0.4, 0));
  g.add(mesh(cyl(0.3, 0.3, 0.06, 14), mat('#264653'), 0, 0.82, 0));
  return g;
}

/** Kiosco de plaza: base octagonal, columnas, techo y cúpula (reinterpretación estilizada). */
export function kiosk(): THREE.Group {
  const g = new THREE.Group();
  const white = mat('#fdf6e3');
  const roofM = mat('#2a9d8f', { rough: 0.5, metal: 0.2 });
  const iron = mat('#1d1d1d', { metal: 0.5, rough: 0.4 });
  g.add(mesh(cyl(6, 6.3, 1.2, 8), mat('#e8d6b9'), 0, 0.6, 0));
  g.add(mesh(cyl(6.1, 6.1, 0.15, 8), white, 0, 1.25, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    g.add(mesh(cyl(0.18, 0.2, 4.2, 10), white, Math.cos(a) * 5.4, 3.3, Math.sin(a) * 5.4));
    // Barandal.
    const a2 = a + Math.PI / 8;
    if (i !== 2) {
      const rail = mesh(box(4.1, 0.08, 0.08), iron, Math.cos(a2) * 5.1, 2.15, Math.sin(a2) * 5.1);
      rail.rotation.y = -a2 + Math.PI / 2;
      g.add(rail);
    }
  }
  const roof = mesh(new THREE.ConeGeometry(7, 2.4, 8), roofM, 0, 6.6, 0);
  roof.rotation.y = Math.PI / 8;
  g.add(roof);
  g.add(mesh(cyl(1.3, 1.5, 1.2, 8), white, 0, 8.2, 0));
  g.add(mesh(new THREE.SphereGeometry(1.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), roofM, 0, 8.8, 0));
  g.add(mesh(sphere(0.25, 10, 8), mat('#ffd166', { metal: 0.7, rough: 0.3 }), 0, 10.4, 0));
  // Escalones.
  for (let i = 0; i < 3; i++) g.add(mesh(box(2.4, 0.4, 0.5), mat('#e8d6b9'), 0, 0.2 + i * 0.4, 6.6 - i * 0.45));
  return g;
}

export function palapa(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.08, 0.1, 2.6, 8), mat('#8d6e63'), 0, 1.3, 0));
  const thatch = mesh(new THREE.ConeGeometry(1.8, 1.0, 12), mat('#d4a373', { rough: 1, flat: true }), 0, 2.85, 0);
  g.add(thatch);
  return g;
}

export function shippingContainer(color: string): THREE.Group {
  const g = new THREE.Group();
  const m = mat(color, { rough: 0.6, metal: 0.3 });
  g.add(mesh(box(6, 2.6, 2.4), m, 0, 1.3, 0));
  for (let i = 0; i < 14; i++) g.add(mesh(box(0.06, 2.4, 2.45), mat(color, { rough: 0.5, metal: 0.3 }), -2.9 + i * 0.45, 1.3, 0, false));
  return g;
}

export function crane(): THREE.Group {
  const g = new THREE.Group();
  const red = mat('#e63946', { rough: 0.5, metal: 0.3 });
  const white = mat('#f1faee');
  for (const x of [-4, 4])
    for (const z of [-3, 3]) {
      g.add(mesh(box(0.6, 22, 0.6), (x + z) % 2 ? red : white, x, 11, z));
    }
  g.add(mesh(box(9, 1.2, 7), red, 0, 22, 0));
  g.add(mesh(box(1.4, 1.4, 38), red, 0, 23.2, -10));
  g.add(mesh(rbox(3, 2.4, 3, 0.2), white, 0, 20, 2));
  return g;
}

export function ship(): THREE.Group {
  const g = new THREE.Group();
  const hull = mat('#1d3557', { rough: 0.6 });
  g.add(mesh(rbox(10, 5, 60, 2, 3), hull, 0, 1.5, 0));
  g.add(mesh(box(10.2, 1.2, 58), mat('#e63946'), 0, -0.5, 0));
  g.add(mesh(rbox(8, 7, 9, 0.5), mat('#f1faee'), 0, 7, 22));
  g.add(mesh(cyl(1.2, 1.2, 4, 12), mat('#ffb703'), 0, 12, 22));
  const cols = ['#e63946', '#2a9d8f', '#f1c40f', '#457b9d', '#f4a261'];
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 2; j++) {
      const c = shippingContainer(cols[(i + j * 3) % cols.length]);
      c.rotation.y = Math.PI / 2;
      c.position.set(j ? 2.2 : -2.2, 4 + (i % 2) * 2.6, -20 + i * 5.5);
      c.scale.set(0.9, 0.9, 0.85);
      g.add(c);
    }
  return g;
}

export function storageTank(color = '#f1faee'): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(5, 5, 7, 24), mat(color, { rough: 0.5, metal: 0.2 }), 0, 3.5, 0));
  g.add(mesh(new THREE.SphereGeometry(5, 24, 8, 0, Math.PI * 2, 0, Math.PI / 5), mat(color), 0, 3.3, 0));
  g.add(mesh(cyl(5.05, 5.05, 0.4, 24), mat('#ef8354'), 0, 5.5, 0));
  // Escalera espiral.
  for (let i = 0; i < 10; i++) {
    const a = i * 0.3;
    g.add(mesh(box(0.6, 0.08, 0.3), mat('#2b2d42'), Math.cos(a) * 5.3, 0.6 + i * 0.65, Math.sin(a) * 5.3, false));
  }
  return g;
}

/** Puesto de comida callejera (decorativo). */
export function foodStall(name: string, color = '#ef476f'): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(2.2, 1.0, 1.0, 0.08), mat('#f1faee'), 0, 0.5, 0));
  g.add(mesh(rbox(2.3, 0.08, 1.1, 0.03), mat('#adb5bd', { metal: 0.6, rough: 0.3 }), 0, 1.04, 0));
  for (const x of [-1, 1]) g.add(mesh(cyl(0.04, 0.04, 1.4, 6), mat('#adb5bd'), x * 1.05, 1.75, -0.45));
  const roof = mesh(rbox(2.6, 0.1, 1.5, 0.04), mat(color), 0, 2.45, -0.15);
  roof.rotation.x = 0.12;
  g.add(roof);
  const s = mesh(new THREE.PlaneGeometry(2, 0.38), new THREE.MeshStandardMaterial({ map: signTex(name, color), roughness: 0.6 }), 0, 0.6, 0.51, false);
  g.add(s);
  g.add(mesh(cyl(0.35, 0.35, 0.05, 16), mat('#2b2d42', { metal: 0.6 }), -0.5, 1.1, 0, false));
  return g;
}

export function planter(color = '#e76f51'): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(rbox(1.4, 0.6, 1.4, 0.1), mat(color), 0, 0.3, 0));
  g.add(mesh(sphere(0.6, 10, 8), mat('#52b788', { flat: true }), 0, 0.85, 0));
  g.add(mesh(sphere(0.18, 8, 6), mat('#ff4d8d', { flat: true }), 0.3, 1.1, 0.2));
  g.add(mesh(sphere(0.15, 8, 6), mat('#ffd166', { flat: true }), -0.3, 1.05, -0.1));
  return g;
}

export function busStop(): THREE.Group {
  const g = new THREE.Group();
  const frame = mat('#264653', { metal: 0.4 });
  for (const x of [-1.6, 1.6]) g.add(mesh(cyl(0.06, 0.06, 2.6, 8), frame, x, 1.3, -0.6));
  g.add(mesh(rbox(3.6, 0.12, 1.6, 0.05), mat('#2a9d8f'), 0, 2.65, -0.2));
  g.add(mesh(box(3.2, 1.8, 0.05), mat('#a8dadc', { transparent: true, opacity: 0.45, rough: 0.1 }), 0, 1.5, -0.62, false));
  g.add(mesh(rbox(2.6, 0.08, 0.45, 0.03), mat('#e9c46a'), 0, 0.5, -0.4));
  return g;
}

/** Cartel informativo de zona (con etiqueta de categoría geográfica). */
export function infoPost(color = '#264653'): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.06, 0.06, 1.4, 8), mat('#2b2d42'), 0, 0.7, 0));
  const p = mesh(rbox(1.0, 0.7, 0.08, 0.04), mat(color), 0, 1.6, 0);
  p.rotation.x = -0.15;
  g.add(p);
  g.add(mesh(sphere(0.12, 10, 8), mat('#ffd166', { emissive: '#ffd166', emissiveIntensity: 0.6 }), 0, 2.1, 0, false));
  return g;
}

export function boat(color = '#ffffff'): THREE.Group {
  const g = new THREE.Group();
  const hull = mesh(rbox(1.6, 0.7, 4.5, 0.35, 3), mat(color), 0, 0.2, 0);
  g.add(hull);
  g.add(mesh(box(1.7, 0.15, 4.4), mat('#118ab2'), 0, 0.45, 0, false));
  g.add(mesh(rbox(0.8, 0.6, 1.0, 0.1), mat('#f1faee'), 0, 0.85, 0.6));
  return g;
}
