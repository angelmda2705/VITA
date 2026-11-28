import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const gcache = new Map<string, THREE.BufferGeometry>();

/** Caja con bordes redondeados (cacheada). */
export function rbox(w: number, h: number, d: number, r = 0.04, seg = 2): THREE.BufferGeometry {
  const k = `rb${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${r}:${seg}`;
  let g = gcache.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
    gcache.set(k, g);
  }
  return g;
}

export function box(w: number, h: number, d: number): THREE.BufferGeometry {
  const k = `b${w}:${h}:${d}`;
  let g = gcache.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    gcache.set(k, g);
  }
  return g;
}

export function cyl(rt: number, rb: number, h: number, seg = 16): THREE.BufferGeometry {
  const k = `c${rt}:${rb}:${h}:${seg}`;
  let g = gcache.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(rt, rb, h, seg);
    gcache.set(k, g);
  }
  return g;
}

export function sphere(r: number, ws = 16, hs = 12): THREE.BufferGeometry {
  const k = `s${r}:${ws}:${hs}`;
  let g = gcache.get(k);
  if (!g) {
    g = new THREE.SphereGeometry(r, ws, hs);
    gcache.set(k, g);
  }
  return g;
}

export function capsule(r: number, len: number, cap = 4, rad = 10): THREE.BufferGeometry {
  const k = `cap${r}:${len}:${cap}:${rad}`;
  let g = gcache.get(k);
  if (!g) {
    g = new THREE.CapsuleGeometry(r, len, cap, rad);
    gcache.set(k, g);
  }
  return g;
}

export function torus(r: number, t: number, rs = 10, ts = 24, arc = Math.PI * 2): THREE.BufferGeometry {
  const k = `t${r}:${t}:${rs}:${ts}:${arc}`;
  let g = gcache.get(k);
  if (!g) {
    g = new THREE.TorusGeometry(r, t, rs, ts, arc);
    gcache.set(k, g);
  }
  return g;
}

/** Torno: perfil (radio, altura) girado alrededor del eje Y. */
export function lathe(points: [number, number][], seg = 24): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
}

export function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/**
 * Agrupa geometría estática por material y la fusiona: pocas llamadas de dibujo
 * para toda la ciudad, aunque esté hecha de miles de piezas.
 */
export class StaticBatcher {
  private parts = new Map<THREE.Material | string, THREE.BufferGeometry[]>();
  private shadowless = new Set<THREE.Material | string>();
  private vcProps = new Map<string, { r: number; m: number; side: THREE.Side }>();

  /** Materiales lisos (sin textura ni emisión) se fusionan por color de vértice. */
  private static eligible(m: THREE.Material): m is THREE.MeshStandardMaterial {
    const s = m as THREE.MeshStandardMaterial;
    if (!s.isMeshStandardMaterial || s.map || s.transparent || s.vertexColors) return false;
    if ((s.userData as { glowBase?: number }).glowBase !== undefined) return false;
    if (s.emissive && s.emissive.r + s.emissive.g + s.emissive.b > 0.001) return false;
    return true;
  }

  add(geo: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4, castShadow = true): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    let key: THREE.Material | string = material;
    if (StaticBatcher.eligible(material)) {
      const r = Math.round(material.roughness * 4) / 4;
      const mt = Math.round(material.metalness * 4) / 4;
      key = `vc|${r}|${mt}|${material.side}|${castShadow ? 1 : 0}`;
      this.vcProps.set(key, { r, m: mt, side: material.side });
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
      const n = g.attributes.position.count;
      const c = material.color;
      const cols = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    } else {
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    const list = this.parts.get(key) ?? [];
    list.push(g);
    this.parts.set(key, list);
    if (!castShadow) this.shadowless.add(key);
  }

  addMesh(m: THREE.Mesh, parentMatrix?: THREE.Matrix4): void {
    m.updateMatrix();
    const mat4 = parentMatrix ? parentMatrix.clone().multiply(m.matrix) : m.matrix.clone();
    this.add(m.geometry, m.material as THREE.Material, mat4, m.castShadow);
  }

  /** Agrega todos los meshes de un objeto (con sus transformaciones). */
  addObject(o: THREE.Object3D): void {
    o.updateMatrixWorld(true);
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        const m = c as THREE.Mesh;
        this.add(m.geometry, m.material as THREE.Material, m.matrixWorld.clone(), m.castShadow);
      }
    });
  }

  build(): THREE.Group {
    const g = new THREE.Group();
    for (const [key, geos] of this.parts) {
      let material: THREE.Material;
      if (typeof key === 'string') {
        const p = this.vcProps.get(key)!;
        material = vcMaterial(p.r, p.m, p.side);
      } else material = key;
      // Fusionar en lotes para mantener buffers de tamaño razonable.
      for (let i = 0; i < geos.length; i += 600) {
        const merged = mergeGeometries(geos.slice(i, i + 600), false);
        if (!merged) continue;
        merged.computeBoundingSphere();
        const m = new THREE.Mesh(merged, material);
        m.castShadow = !this.shadowless.has(key);
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        g.add(m);
      }
    }
    this.parts.clear();
    return g;
  }
}

let vcFactory: ((r: number, m: number, side: THREE.Side) => THREE.Material) | null = null;
/** Inyecta el creador de materiales con color por vértice (evita dependencia circular). */
export function setVertexColorMaterial(f: (r: number, m: number, side: THREE.Side) => THREE.Material): void {
  vcFactory = f;
}
function vcMaterial(r: number, m: number, side: THREE.Side): THREE.Material {
  return vcFactory ? vcFactory(r, m, side) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: m, side });
}
