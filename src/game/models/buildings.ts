import * as THREE from 'three';
import type { Building } from '../../core/world/cityLayout';
import { box, cyl, rbox, sphere, type StaticBatcher } from '../art/geo';
import { glowMats, mat } from '../art/materials';
import { papelPicadoTex, signTex, windowTex } from '../art/textures';

export interface Collider {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

const FLOOR_H = 3.3;

const winMats = new Map<string, THREE.MeshStandardMaterial>();
function windowMat(style: 'colonial' | 'modern' | 'house' | 'shop'): THREE.MeshStandardMaterial {
  let m = winMats.get(style);
  if (!m) {
    const t = windowTex(style);
    m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.25, metalness: 0.1, emissive: new THREE.Color('#ffc46b'), emissiveMap: t, emissiveIntensity: 0, side: THREE.DoubleSide });
    (m.userData as { glowBase: number }).glowBase = 0;
    glowMats.push(m);
    winMats.set(style, m);
  }
  return m;
}

/** Utilidad para agregar piezas en el espacio local del edificio. */
class Kit {
  readonly base: THREE.Matrix4;
  constructor(
    readonly batch: StaticBatcher,
    x: number,
    z: number,
    yaw: number,
  ) {
    this.base = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
  }
  add(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, shadow = true, sx = 1, sy = 1, sz = 1): void {
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    this.batch.add(geo, m, this.base.clone().multiply(local), shadow);
  }
}

function plane(w: number, h: number): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(w, h);
}

/** Ventanas en una fachada (plano z = d/2 local, mirando +z) con rotación por cara. */
function facadeWindows(k: Kit, style: 'colonial' | 'modern' | 'house' | 'shop', faceW: number, faceOffset: number, ry: number, floors: number, startFloor: number, spacing: number, size: [number, number], skipCenter = false) {
  const m = windowMat(style);
  const n = Math.max(1, Math.floor((faceW - 1.2) / spacing));
  const geo = plane(size[0], size[1]);
  for (let f = startFloor; f < floors; f++) {
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * spacing;
      if (skipCenter && f === 0 && Math.abs(u) < spacing * 0.6) continue;
      const y = f * FLOOR_H + FLOOR_H * 0.55;
      const lx = Math.cos(ry) * u + Math.sin(ry) * faceOffset;
      const lz = -Math.sin(ry) * u + Math.cos(ry) * faceOffset;
      k.add(geo, m, lx, y, lz, ry, 0, 0, false);
    }
  }
}

function sign(k: Kit, text: string, bg: string, w: number, y: number, z: number): void {
  const m = new THREE.MeshStandardMaterial({ map: signTex(text, bg), roughness: 0.5, emissive: new THREE.Color('#ffffff'), emissiveMap: signTex(text, bg), emissiveIntensity: 0.05 });
  (m.userData as { glowBase: number }).glowBase = 0.05;
  glowMats.push(m);
  k.add(rbox(w + 0.2, w * 0.19 + 0.2, 0.18, 0.08), mat('#2b2d42'), 0, y, z - 0.05);
  k.add(plane(w, w * 0.1875), m, 0, y, z + 0.05, 0, 0, 0, false);
}

/** Construye un edificio estilizado en el lote indicado. */
export function buildBuilding(b: Building, batch: StaticBatcher, colliders: Collider[]): void {
  const yaw = b.face === 's' ? 0 : b.face === 'n' ? Math.PI : b.face === 'e' ? Math.PI / 2 : -Math.PI / 2;
  const lw = b.face === 'n' || b.face === 's' ? b.w : b.d;
  const ld = b.face === 'n' || b.face === 's' ? b.d : b.w;
  const k = new Kit(batch, b.x, b.z, yaw);
  const H = b.floors * FLOOR_H;
  const wall = mat(b.color, { rough: 0.85 });
  const accent = mat(b.accent, { rough: 0.6 });
  const trim = mat('#fdf6e3', { rough: 0.7 });
  const dark = mat('#2b2d42', { rough: 0.6 });
  colliders.push({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 });
  const fz = ld / 2; // fachada frontal en +z local

  const body = (h = H, inset = 0) => k.add(rbox(lw - inset, h, ld - inset, 0.12, 2), wall, 0, h / 2, 0);
  const base = () => k.add(box(lw + 0.06, 0.6, ld + 0.06), mat(shade(b.color, -0.25), { rough: 0.9 }), 0, 0.3, 0);
  const cornice = (y: number) => k.add(rbox(lw + 0.4, 0.35, ld + 0.4, 0.1), trim, 0, y, 0);
  const door = (w = 1.4, h = 2.4, color = '#6d4c41') => {
    k.add(rbox(w + 0.3, h + 0.2, 0.2, 0.05), trim, 0, (h + 0.2) / 2, fz + 0.02);
    k.add(rbox(w, h, 0.12, 0.03), mat(color, { rough: 0.6 }), 0, h / 2, fz + 0.1);
    k.add(sphere(0.05, 8, 6), mat('#ffd166', { metal: 0.8, rough: 0.3 }), w * 0.35, h * 0.48, fz + 0.2, 0, 0, 0, false);
  };
  const sideWindows = (style: 'colonial' | 'modern' | 'house' | 'shop', start = 0, spacing = 3, size: [number, number] = [1.3, 1.7]) => {
    facadeWindows(k, style, ld, lw / 2 + 0.02, Math.PI / 2, b.floors, start, spacing, size);
    facadeWindows(k, style, ld, lw / 2 + 0.02, -Math.PI / 2, b.floors, start, spacing, size);
  };

  switch (b.style) {
    case 'colonial':
    case 'church': {
      body();
      base();
      cornice(H + 0.15);
      // Pretil ondulado tipo barroco sencillo.
      k.add(rbox(lw * 0.5, 0.9, 0.3, 0.12), wall, 0, H + 0.7, fz - 0.15);
      facadeWindows(k, 'colonial', lw, fz + 0.02, 0, b.floors, 0, 2.6, [1.4, 2.1], true);
      sideWindows('colonial', 0, 3, [1.2, 1.9]);
      door(1.6, 2.6, '#5d4037');
      // Balcones de hierro forjado en pisos superiores.
      const iron = mat('#1d1d1d', { rough: 0.4, metal: 0.5 });
      for (let f = 1; f < b.floors; f++) {
        const n = Math.max(1, Math.floor((lw - 1.2) / 2.6));
        for (let i = 0; i < n; i++) {
          const u = (i - (n - 1) / 2) * 2.6;
          const y = f * FLOOR_H + 0.15;
          k.add(rbox(1.9, 0.12, 0.7, 0.04), trim, u, y, fz + 0.35);
          k.add(box(1.9, 0.04, 0.04), iron, u, y + 0.95, fz + 0.68, 0, 0, 0, false);
          for (let r = 0; r < 9; r++) k.add(box(0.025, 0.9, 0.025), iron, u - 0.9 + r * 0.225, y + 0.5, fz + 0.68, 0, 0, 0, false);
        }
      }
      // Pilastras.
      for (const s of [-1, 1]) k.add(box(0.4, H, 0.25), trim, (s * lw) / 2 - s * 0.2, H / 2, fz + 0.05);
      if (b.style === 'church') {
        const tw = 3.4;
        k.add(rbox(tw, 5, tw, 0.1), wall, -lw / 2 + tw / 2 + 0.2, H + 2.5, fz - tw / 2);
        k.add(rbox(tw + 0.3, 0.3, tw + 0.3, 0.1), trim, -lw / 2 + tw / 2 + 0.2, H + 5.1, fz - tw / 2);
        k.add(new THREE.ConeGeometry(tw * 0.6, 2.8, 8), mat('#e76f51'), -lw / 2 + tw / 2 + 0.2, H + 6.6, fz - tw / 2);
        k.add(new THREE.TorusGeometry(0.8, 0.12, 8, 24, Math.PI), trim, -lw / 2 + tw / 2 + 0.2, H + 3, fz + 0.01);
        k.add(new THREE.CircleGeometry(0.9, 24), mat('#3a86ff', { emissive: '#3a86ff', emissiveIntensity: 0.15 }), 0, H - 1.0, fz + 0.03, 0, 0, 0, false);
      }
      break;
    }
    case 'house': {
      body();
      base();
      // Pretil y tinaco en la azotea (muy común en la región).
      k.add(rbox(lw + 0.2, 0.5, ld + 0.2, 0.08), mat(shade(b.color, -0.1)), 0, H + 0.25, 0);
      k.add(cyl(0.55, 0.6, 1.2, 14), mat('#2b2d42', { rough: 0.5 }), lw * 0.25, H + 0.9, -ld * 0.2);
      k.add(sphere(0.56, 14, 8), mat('#2b2d42', { rough: 0.5 }), lw * 0.25, H + 1.5, -ld * 0.2, 0, 0, 0, true, 1, 0.3, 1);
      facadeWindows(k, 'house', lw, fz + 0.02, 0, b.floors, 0, 3.2, [1.4, 1.4], true);
      sideWindows('house', 0, 3.4, [1.2, 1.2]);
      door(1.1, 2.2, b.accent);
      // Porche con losa y columnas.
      k.add(rbox(3.2, 0.18, 1.6, 0.06), mat('#f1faee'), 0, 2.75, fz + 0.8);
      for (const s of [-1, 1]) k.add(cyl(0.09, 0.09, 2.7, 10), mat('#f1faee'), s * 1.45, 1.35, fz + 1.45);
      // Macetas y bugambilia.
      k.add(cyl(0.3, 0.22, 0.45, 12), mat('#c65d3b'), -lw / 2 + 0.8, 0.22, fz + 0.5);
      k.add(sphere(0.5, 10, 8), mat(['#ff4d8d', '#c77dff', '#ff7b54'][Math.abs(Math.round(b.x)) % 3], { flat: true }), -lw / 2 + 0.8, 0.8, fz + 0.5);
      // Barda baja al frente.
      k.add(box(lw * 0.3, 0.9, 0.2), mat(shade(b.color, 0.15)), -lw * 0.33, 0.45, fz + 1.9);
      k.add(box(lw * 0.3, 0.9, 0.2), mat(shade(b.color, 0.15)), lw * 0.33, 0.45, fz + 1.9);
      break;
    }
    case 'shop': {
      body();
      base();
      cornice(H + 0.1);
      // Cortina metálica enrollable y toldo de colores.
      k.add(rbox(lw * 0.7, 2.6, 0.15, 0.03), mat('#adb5bd', { metal: 0.5, rough: 0.4 }), 0, 1.3, fz + 0.05);
      for (let i = 0; i < 8; i++) k.add(box(lw * 0.7, 0.02, 0.02), mat('#868e96'), 0, 0.3 + i * 0.3, fz + 0.14, 0, 0, 0, false);
      const awn = mat(b.color === '#ffd166' ? '#ef476f' : '#ffd166');
      for (let i = 0; i < 6; i++) {
        const w = (lw * 0.8) / 6;
        k.add(box(w, 0.06, 1.3), i % 2 ? awn : mat('#ffffff'), -lw * 0.4 + w * (i + 0.5), 3.0, fz + 0.6, 0, 0.35, 0, true);
      }
      if (b.sign) sign(k, b.sign, b.accent, Math.min(lw * 0.8, 6), H - 0.6 > 3.6 ? 3.9 : 3.65, fz + 0.12);
      if (b.floors > 1) facadeWindows(k, 'shop', lw, fz + 0.02, 0, b.floors, 1, 2.8, [1.5, 1.5]);
      break;
    }
    case 'workshop': {
      // Nave con techo de lámina curvo.
      body(H, 0);
      base();
      const roof = new THREE.CylinderGeometry(lw / 2 + 0.4, lw / 2 + 0.4, ld + 0.6, 24, 1, false, -Math.PI / 2, Math.PI);
      k.add(roof, mat('#90a4ae', { metal: 0.4, rough: 0.45 }), 0, H - 0.2, 0, 0, Math.PI / 2, 0, true, 1, 0.28, 1);
      // Portón grande abierto (vano oscuro) y franjas de seguridad.
      k.add(box(8, 4.6, 0.1), mat('#1b1f2a', { rough: 1 }), -2, 2.3, fz + 0.02);
      for (let i = 0; i < 10; i++) k.add(box(0.5, 0.2, 0.05), i % 2 ? mat('#ffd166') : mat('#1d1d1d'), -6 + i * 0.5 + 0.25 - 0.25 * 0 + 0.0 + 1.75, 4.7, fz + 0.08, 0, 0, 0, false);
      k.add(rbox(8.4, 0.3, 0.3, 0.1), accent, -2, 4.9, fz + 0.1);
      door(1.2, 2.3, '#ff7a3d');
      facadeWindows(k, 'modern', lw * 0.35, fz + 0.02, 0, b.floors, 1, 2.4, [1.8, 1.2]);
      sideWindows('modern', 1, 3, [1.8, 1.0]);
      if (b.sign) sign(k, b.sign, '#ff7a3d', 7, H + 1.4, fz + 0.2);
      break;
    }
    case 'restaurant': {
      body();
      base();
      cornice(H + 0.12);
      facadeWindows(k, 'colonial', lw, fz + 0.02, 0, b.floors, 0, 3, [1.6, 2.0], true);
      sideWindows('house', 0, 3.2, [1.3, 1.3]);
      door(1.6, 2.5, '#e76f51');
      // Toldo continuo y papel picado.
      k.add(rbox(lw * 0.9, 0.12, 1.6, 0.05), mat('#e76f51'), 0, 3.0, fz + 0.75, 0, 0.25, 0);
      const pp = new THREE.MeshStandardMaterial({ map: papelPicadoTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
      for (let i = 0; i < 2; i++) k.add(plane(lw * 0.9, 0.45), pp, 0, 3.75 + i * 0.6, fz + 1.6 + i * 0.5, 0, 0, 0, false);
      if (b.sign) sign(k, b.sign, '#e76f51', Math.min(lw * 0.85, 9), H + 0.9, fz + 0.15);
      break;
    }
    case 'market': {
      body();
      base();
      // Fachada de vidrio con marcos.
      k.add(box(lw * 0.8, 3.2, 0.08), mat('#a8dadc', { rough: 0.1, metal: 0.3, transparent: true, opacity: 0.85 }), 0, 1.8, fz + 0.04, 0, 0, 0, false);
      for (let i = 0; i <= 8; i++) k.add(box(0.12, 3.3, 0.14), dark, -lw * 0.4 + (i * lw * 0.8) / 8, 1.8, fz + 0.08);
      k.add(rbox(lw + 0.6, 0.6, 2.6, 0.1), accent, 0, H + 0.2, fz + 0.4);
      if (b.sign) sign(k, b.sign, b.accent, Math.min(lw * 0.6, 12), H + 1.6, fz + 0.2);
      break;
    }
    case 'tower':
    case 'lab': {
      body();
      base();
      const glass = mat(b.style === 'tower' ? '#8ecae6' : '#bde0fe', { rough: 0.08, metal: 0.5 });
      for (let f = 0; f < b.floors; f++) {
        k.add(box(lw - 0.6, FLOOR_H * 0.6, 0.06), glass, 0, f * FLOOR_H + FLOOR_H * 0.55, fz + 0.03, 0, 0, 0, false);
        k.add(box(0.06, FLOOR_H * 0.6, ld - 0.6), glass, lw / 2 + 0.03, f * FLOOR_H + FLOOR_H * 0.55, 0, 0, 0, 0, false);
        k.add(box(0.06, FLOOR_H * 0.6, ld - 0.6), glass, -lw / 2 - 0.03, f * FLOOR_H + FLOOR_H * 0.55, 0, 0, 0, 0, false);
        k.add(box(lw + 0.1, 0.18, ld + 0.1), accent, 0, (f + 1) * FLOOR_H - 0.1, 0);
      }
      k.add(rbox(4, 0.2, 2.4, 0.08), accent, 0, 3.0, fz + 1.1);
      door(2, 2.5, '#264653');
      if (b.style === 'lab') {
        k.add(cyl(0.05, 0.05, 3, 6), mat('#adb5bd'), lw * 0.3, H + 1.5, 0);
        k.add(sphere(0.25, 10, 8), mat('#ef476f', { emissive: '#ef476f', emissiveIntensity: 0.4 }), lw * 0.3, H + 3.1, 0);
      }
      if (b.sign) sign(k, b.sign, b.accent, Math.min(lw * 0.8, 9), H + 0.9, fz + 0.15);
      break;
    }
    case 'clinic': {
      body();
      base();
      cornice(H + 0.1);
      k.add(box(lw + 0.04, 0.5, ld + 0.04), mat('#2a9d8f'), 0, 1.2, 0, 0, 0, 0, false);
      facadeWindows(k, 'modern', lw, fz + 0.02, 0, b.floors, 0, 3, [1.6, 1.3], true);
      sideWindows('modern', 0, 3, [1.6, 1.3]);
      door(1.8, 2.4, '#2a9d8f');
      // Cruz verde de primeros auxilios (símbolo de seguridad, no emblema protegido).
      const g = mat('#2a9d8f', { emissive: '#2a9d8f', emissiveIntensity: 0.3 });
      k.add(box(1.6, 0.5, 0.1), g, lw * 0.3, H - 0.8, fz + 0.06, 0, 0, 0, false);
      k.add(box(0.5, 1.6, 0.1), g, lw * 0.3, H - 0.8, fz + 0.06, 0, 0, 0, false);
      if (b.sign) sign(k, b.sign, '#2a9d8f', 6, 3.5, fz + 0.15);
      break;
    }
    case 'factory': {
      body();
      base();
      // Techo en diente de sierra.
      for (let i = 0; i < 5; i++) {
        const z = -ld / 2 + (i + 0.5) * (ld / 5);
        k.add(box(lw, 0.15, ld / 5 / Math.cos(0.5)), mat('#adb5bd', { metal: 0.3 }), 0, H + 0.9, z, 0, 0.5, 0);
        k.add(box(lw - 0.2, 1.6, 0.1), mat('#bde0fe', { rough: 0.1, metal: 0.3 }), 0, H + 0.8, z + ld / 10 - 0.05, 0, 0, 0, false);
      }
      // Chimeneas con franjas.
      for (const s of [-1, 1]) {
        const cx = s * lw * 0.3;
        for (let j = 0; j < 4; j++) k.add(cyl(0.7, 0.75, 2.5, 14), j % 2 ? mat('#e63946') : mat('#f1faee'), cx, H + 1.25 + j * 2.5, -ld * 0.3);
      }
      k.add(box(10, 4.5, 0.1), mat('#1b1f2a'), 0, 2.25, fz + 0.02);
      for (let i = 0; i < 10; i++) k.add(box(1, 0.25, 0.05), i % 2 ? mat('#ffd166') : mat('#1d1d1d'), -4.5 + i, 4.65, fz + 0.08, 0, 0, 0, false);
      sideWindows('modern', 0, 4, [2.5, 1.4]);
      if (b.sign) sign(k, b.sign, '#fb8500', 9, H - 0.7, fz + 0.15);
      break;
    }
    case 'warehouse': {
      body();
      base();
      const roof = new THREE.CylinderGeometry(lw / 2 + 0.3, lw / 2 + 0.3, ld + 0.4, 18, 1, false, -Math.PI / 2, Math.PI);
      k.add(roof, mat('#b0bec5', { metal: 0.4, rough: 0.5 }), 0, H - 0.2, 0, 0, Math.PI / 2, 0, true, 1, 0.22, 1);
      for (let i = 0; i < 12; i++) k.add(box(0.08, H, 0.08), mat(shade(b.color, -0.2)), -lw / 2 + 0.5 + i * ((lw - 1) / 11), H / 2, fz + 0.03, 0, 0, 0, false);
      k.add(box(5, 4, 0.1), mat('#495057'), 0, 2, fz + 0.06);
      k.add(box(5.2, 0.3, 0.2), accent, 0, 4.15, fz + 0.1);
      break;
    }
  }
}

/** Aclara (+) u oscurece (−) un color hex. */
export function shade(hex: string, amt: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + amt, 0, 1));
  return '#' + c.getHexString();
}
