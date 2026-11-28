import * as THREE from 'three';

export type Col =
  | { k: 'box'; minX: number; minZ: number; maxX: number; maxZ: number; minY: number; maxY: number }
  | { k: 'circle'; x: number; z: number; r: number; minY: number; maxY: number };

/**
 * Colisiones eficientes para un mundo a pie: cilindro del jugador contra cajas y
 * círculos en planta, con rejilla espacial para consultar solo lo cercano.
 */
export class CollisionWorld {
  private cols: Col[] = [];
  private grid = new Map<string, number[]>();
  private readonly cell = 8;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;
  /** Límites para la cámara en interiores (no sale por las puertas). */
  camBounds: { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null = null;
  /** Obstáculos móviles (autos, peatones), reconstruidos cada cuadro. */
  dynamic: Col[] = [];
  ground: (x: number, z: number) => number = () => 0;

  addBox(minX: number, minZ: number, maxX: number, maxZ: number, minY = -1, maxY = 50): void {
    this.insert({ k: 'box', minX, minZ, maxX, maxZ, minY, maxY });
  }

  addCircle(x: number, z: number, r: number, minY = -1, maxY = 50): void {
    this.insert({ k: 'circle', x, z, r, minY, maxY });
  }

  /** Caja orientada aproximada por su caja envolvente (suficiente para muebles). */
  addObjectBox(o: THREE.Object3D, pad = 0): void {
    const b = new THREE.Box3().setFromObject(o);
    this.addBox(b.min.x - pad, b.min.z - pad, b.max.x + pad, b.max.z + pad, b.min.y, b.max.y);
  }

  private insert(c: Col): void {
    const idx = this.cols.length;
    this.cols.push(c);
    const [x0, z0, x1, z1] = c.k === 'box' ? [c.minX, c.minZ, c.maxX, c.maxZ] : [c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r];
    for (let gx = Math.floor(x0 / this.cell); gx <= Math.floor(x1 / this.cell); gx++)
      for (let gz = Math.floor(z0 / this.cell); gz <= Math.floor(z1 / this.cell); gz++) {
        const k = gx + ',' + gz;
        const l = this.grid.get(k);
        if (l) l.push(idx);
        else this.grid.set(k, [idx]);
      }
  }

  near(x: number, z: number, r: number): Col[] {
    const out = new Set<number>();
    for (let gx = Math.floor((x - r) / this.cell); gx <= Math.floor((x + r) / this.cell); gx++)
      for (let gz = Math.floor((z - r) / this.cell); gz <= Math.floor((z + r) / this.cell); gz++) {
        const l = this.grid.get(gx + ',' + gz);
        if (l) for (const i of l) out.add(i);
      }
    const res = [...out].map((i) => this.cols[i]);
    for (const d of this.dynamic) if (d.k === 'circle' && Math.abs(d.x - x) < r + d.r + 2 && Math.abs(d.z - z) < r + d.r + 2) res.push(d);
    return res;
  }

  /** Empuja un círculo (x,z,r) fuera de los obstáculos. Devuelve la posición corregida. */
  resolve(pos: THREE.Vector3, r: number, height = 1.7): THREE.Vector3 {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const c of this.near(pos.x, pos.z, r + 1)) {
        if (pos.y + height < c.minY || pos.y > c.maxY - 0.05) continue;
        if (c.k === 'box') {
          const cx = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
          const cz = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
          const dx = pos.x - cx;
          const dz = pos.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              pos.x = cx + (dx / d) * r;
              pos.z = cz + (dz / d) * r;
            } else {
              // Dentro de la caja: salir por el lado más cercano.
              const opts = [
                [pos.x - c.minX + r, -1, 0],
                [c.maxX - pos.x + r, 1, 0],
                [pos.z - c.minZ + r, 0, -1],
                [c.maxZ - pos.z + r, 0, 1],
              ].sort((a, b) => a[0] - b[0])[0];
              pos.x += opts[1] * opts[0];
              pos.z += opts[2] * opts[0];
            }
            moved = true;
          }
        } else {
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const rr = r + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr && d2 > 1e-8) {
            const d = Math.sqrt(d2);
            pos.x = c.x + (dx / d) * rr;
            pos.z = c.z + (dz / d) * rr;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
    if (this.bounds) {
      pos.x = THREE.MathUtils.clamp(pos.x, this.bounds.minX, this.bounds.maxX);
      pos.z = THREE.MathUtils.clamp(pos.z, this.bounds.minZ, this.bounds.maxZ);
    }
    return pos;
  }

  /** Distancia libre a lo largo de un rayo (para que la cámara no atraviese paredes). */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number {
    let best = maxDist;
    const ray = new THREE.Ray(origin, dir);
    const hit = new THREE.Vector3();
    const end = origin.clone().addScaledVector(dir, maxDist);
    const cx = (origin.x + end.x) / 2;
    const cz = (origin.z + end.z) / 2;
    const box = new THREE.Box3();
    for (const c of this.near(cx, cz, maxDist / 2 + 1)) {
      if (c.k === 'box') box.set(new THREE.Vector3(c.minX, c.minY, c.minZ), new THREE.Vector3(c.maxX, c.maxY, c.maxZ));
      else box.set(new THREE.Vector3(c.x - c.r * 0.7, c.minY, c.z - c.r * 0.7), new THREE.Vector3(c.x + c.r * 0.7, c.maxY, c.z + c.r * 0.7));
      if (box.containsPoint(origin)) continue;
      if (ray.intersectBox(box, hit)) {
        const d = hit.distanceTo(origin);
        if (d < best) best = d;
      }
    }
    return best;
  }

  get count(): number {
    return this.cols.length;
  }
}
