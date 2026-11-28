import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from '../art/materials';

function clean(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
  return n;
}

/** Palmera estilizada: tronco curvo anillado + hojas arqueadas. Devuelve geometrías fusionadas. */
export function palmGeometries(seed = 1): { trunk: THREE.BufferGeometry; leaves: THREE.BufferGeometry; coco: THREE.BufferGeometry } {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const h = 6.5 + rnd() * 2.5;
  const lean = 0.6 + rnd() * 0.8;
  const segs = 9;
  const trunkParts: THREE.BufferGeometry[] = [];
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push(new THREE.Vector3(Math.pow(t, 2) * lean, t * h, 0));
  }
  for (let i = 0; i < segs; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const r0 = 0.22 - i * 0.012;
    const g = new THREE.CylinderGeometry(r0 * 0.88, r0, a.distanceTo(b) * 1.02, 9, 1);
    g.translate(0, a.distanceTo(b) / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate(a.x, a.y, a.z);
    trunkParts.push(clean(g));
    const ring = new THREE.TorusGeometry(r0 * 0.95, 0.03, 5, 10);
    ring.rotateX(Math.PI / 2);
    ring.applyQuaternion(q);
    ring.translate(a.x, a.y + 0.05, a.z);
    trunkParts.push(clean(ring));
  }
  const top = pts[segs];
  const leafParts: THREE.BufferGeometry[] = [];
  const nLeaves = 9;
  for (let i = 0; i < nLeaves; i++) {
    const ang = (i / nLeaves) * Math.PI * 2 + rnd() * 0.3;
    const len = 3.1 + rnd() * 0.9;
    // Hoja: tira con caída parabólica y ancho en forma de huso.
    const seg = 10;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg;
      const w = Math.sin(t * Math.PI) * 0.55 + 0.04;
      const x = t * len;
      const y = 0.55 * t - 1.7 * t * t;
      pos.push(x, y, -w, x, y - 0.06, w);
      if (k < seg) {
        const b = k * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.rotateX((rnd() - 0.5) * 0.3);
    g.rotateY(ang);
    g.translate(top.x, top.y, top.z);
    const ng = g.toNonIndexed();
    ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
    leafParts.push(ng);
  }
  const cocos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const c = new THREE.SphereGeometry(0.16, 8, 6);
    const a = (i / 4) * Math.PI * 2;
    c.translate(top.x + Math.cos(a) * 0.22, top.y - 0.25, top.z + Math.sin(a) * 0.22);
    cocos.push(clean(c));
  }
  return { trunk: mergeGeometries(trunkParts)!, leaves: mergeGeometries(leafParts)!, coco: mergeGeometries(cocos)! };
}

/** Árbol frondoso estilizado (copa de esferas). */
export function treeGeometries(seed = 1): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  let s = seed * 7919 + 13;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const h = 2.6 + rnd() * 1.2;
  const trunk = new THREE.CylinderGeometry(0.16, 0.26, h, 8);
  trunk.translate(0, h / 2, 0);
  const parts: THREE.BufferGeometry[] = [];
  const n = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const r = 1.1 + rnd() * 0.8;
    const g = new THREE.IcosahedronGeometry(r, 1);
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : 0.9 + rnd() * 0.5;
    g.translate(Math.cos(a) * d, h + 0.6 + rnd() * 1.1, Math.sin(a) * d);
    parts.push(clean(g));
  }
  return { trunk: clean(trunk), crown: mergeGeometries(parts)! };
}

export function bushGeometry(seed = 1): THREE.BufferGeometry {
  let s = seed * 104729 + 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.IcosahedronGeometry(0.45 + rnd() * 0.3, 1);
    g.translate((rnd() - 0.5) * 0.9, 0.35 + rnd() * 0.2, (rnd() - 0.5) * 0.9);
    parts.push(clean(g));
  }
  return mergeGeometries(parts)!;
}

/** Crea InstancedMesh para una lista de transformaciones. */
export function instanced(geo: THREE.BufferGeometry, material: THREE.Material, mats: THREE.Matrix4[], shadow = true): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, material, mats.length);
  mats.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = shadow;
  im.receiveShadow = true;
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}

export const NATURE_MATS = {
  palmTrunk: () => mat('#a47148', { rough: 0.9 }),
  palmLeaf: () => mat('#3fae49', { rough: 0.6, side: THREE.DoubleSide }),
  coco: () => mat('#6b4f2a', { rough: 0.8 }),
  treeTrunk: () => mat('#7f5539', { rough: 0.9 }),
  crown: (c = '#5cb85c') => mat(c, { rough: 0.8, flat: true }),
  bush: (c = '#4caf50') => mat(c, { rough: 0.85, flat: true }),
};
