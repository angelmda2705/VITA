import * as THREE from 'three';
import {
  COAST_X,
  LAGOON,
  LANDMARKS,
  RIVER_Z,
  ROADS,
  WORLD_BOUNDS,
  fillerBuildings,
  rng,
  type Building,
} from '../../core/world/cityLayout';
import { box, cyl, mesh, rbox, sphere, StaticBatcher } from '../art/geo';
import { mat } from '../art/materials';
import { grassTex, plazaTex, roadTex, sandTex, sidewalkTex } from '../art/textures';
import { buildBuilding, type Collider } from '../models/buildings';
import { NATURE_MATS, bushGeometry, instanced, palmGeometries, treeGeometries } from '../models/nature';
import {
  bench,
  boat,
  busStop,
  crane,
  foodStall,
  kiosk,
  lampPost,
  lightPool,
  palapa,
  planter,
  ship,
  shippingContainer,
  storageTank,
  trashBin,
} from '../models/propsCity';
import { buildCar } from '../models/vehicles';
import { makeWater } from '../env/Environment';
import { CollisionWorld } from './Collision';

export interface CityBuild {
  group: THREE.Group;
  collision: CollisionWorld;
  water: THREE.Mesh;
  lightPools: THREE.Mesh[];
  buildings: Building[];
}

const SAND_START = 106;
const WATER_Y = -0.35;

/** Altura del terreno (playa en pendiente hacia el mar). */
export function cityGround(x: number, _z: number): number {
  if (x > SAND_START) return Math.max(-0.75, -((x - SAND_START) / (COAST_X + 8 - SAND_START)) * 0.8);
  return 0;
}

function plane(w: number, d: number, m: THREE.Material, x: number, y: number, z: number, repeat?: [number, number]): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  if (repeat) {
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat[0], uv.getY(i) * repeat[1]);
  }
  const p = new THREE.Mesh(g, m);
  p.position.set(x, y, z);
  p.receiveShadow = true;
  return p;
}

function texMat(t: THREE.Texture, color = '#ffffff', rough = 0.95): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t, color, roughness: rough });
}

export function buildCity(): CityBuild {
  const group = new THREE.Group();
  group.name = 'ciudad';
  const col = new CollisionWorld();
  col.bounds = { minX: WORLD_BOUNDS.minX + 2, maxX: COAST_X + 1, minZ: WORLD_BOUNDS.minZ + 2, maxZ: RIVER_Z - 1.2 };
  col.ground = cityGround;
  const batch = new StaticBatcher();
  const r = rng(77);
  const lightPools: THREE.Mesh[] = [];

  // ───────────── Terreno: tierra con hueco para la laguna ─────────────
  const land = new THREE.Shape();
  // Las formas viven en el plano XY; al rotar, y local = −z del mundo.
  land.moveTo(WORLD_BOUNDS.minX - 40, -(WORLD_BOUNDS.minZ - 60));
  land.lineTo(WORLD_BOUNDS.minX - 40, -RIVER_Z);
  land.lineTo(SAND_START, -RIVER_Z);
  land.lineTo(SAND_START, -(WORLD_BOUNDS.minZ - 60));
  land.closePath();
  const hole = new THREE.Path();
  hole.absellipse(LAGOON.x, -LAGOON.z, LAGOON.rx, LAGOON.rz, 0, Math.PI * 2, false, 0);
  land.holes.push(hole);
  const landGeo = new THREE.ShapeGeometry(land, 48);
  landGeo.rotateX(-Math.PI / 2);
  const groundT = grassTex().clone();
  groundT.repeat.set(0.25, 0.25);
  groundT.needsUpdate = true;
  const landMesh = new THREE.Mesh(landGeo, new THREE.MeshStandardMaterial({ map: groundT, color: '#cfe0a8', roughness: 1 }));
  // UV en coordenadas de mundo para repetir la textura.
  const lp = landGeo.attributes.position as THREE.BufferAttribute;
  const luv = landGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < lp.count; i++) luv.setXY(i, lp.getX(i) / 4, lp.getZ(i) / 4);
  landMesh.receiveShadow = true;
  group.add(landMesh);

  // Arena en pendiente hacia el mar.
  const sandGeo = new THREE.PlaneGeometry(COAST_X + 26 - SAND_START, WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 120, 12, 1);
  sandGeo.rotateX(-Math.PI / 2);
  const sp = sandGeo.attributes.position as THREE.BufferAttribute;
  const cx = (COAST_X + 26 + SAND_START) / 2;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i) + cx;
    sp.setY(i, Math.max(-1.6, -((x - SAND_START) / (COAST_X + 8 - SAND_START)) * 0.8));
  }
  sandGeo.computeVertexNormals();
  const sT = sandTex().clone();
  sT.repeat.set(4, 30);
  sT.needsUpdate = true;
  const sand = new THREE.Mesh(sandGeo, texMat(sT, '#ffffff', 1));
  sand.position.set(cx, 0.001, (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2 - 20);
  sand.receiveShadow = true;
  group.add(sand);

  // Agua (mar, río y laguna comparten plano).
  const water = makeWater(1400);
  water.position.set(0, WATER_Y, 0);
  group.add(water);

  // Borde de la laguna: piedras y andador.
  const stone = mat('#b8b2a7', { rough: 1, flat: true });
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    const x = LAGOON.x + Math.cos(a) * (LAGOON.rx + 0.3);
    const z = LAGOON.z + Math.sin(a) * (LAGOON.rz + 0.3);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, -0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r(), r() * 6, r())), new THREE.Vector3(1 + r(), 0.6 + r() * 0.4, 1 + r()));
    batch.add(new THREE.IcosahedronGeometry(0.7, 0), stone, m);
  }
  // Muelle de madera sobre la laguna.
  const wood = mat('#a47148', { rough: 0.8 });
  for (let i = 0; i < 12; i++) batch.add(box(2.2, 0.12, 0.9), wood, new THREE.Matrix4().makeTranslation(LAGOON.x + LAGOON.rx - 2 - i * 0.95, 0.05, LAGOON.z));
  // Colisión: la laguna no se camina (anillo de círculos).
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    col.addCircle(LAGOON.x + Math.cos(a) * (LAGOON.rx - 3), LAGOON.z + Math.sin(a) * (LAGOON.rz - 3), 3.6);
  }
  col.addBox(LAGOON.x - LAGOON.rx + 4, LAGOON.z - LAGOON.rz + 4, LAGOON.x + LAGOON.rx - 4, LAGOON.z + LAGOON.rz - 4);

  // Malecón del río con barandal.
  batch.add(box(SAND_START - WORLD_BOUNDS.minX + 40, 1.2, 1.2), mat('#d6ccc2'), new THREE.Matrix4().makeTranslation((SAND_START + WORLD_BOUNDS.minX - 40) / 2, -0.4, RIVER_Z + 0.4));
  const rail = mat('#2a9d8f', { metal: 0.3 });
  for (let x = WORLD_BOUNDS.minX; x < 50; x += 2.4) batch.add(cyl(0.05, 0.05, 1.1, 6), rail, new THREE.Matrix4().makeTranslation(x, 0.55, RIVER_Z - 0.3));
  batch.add(box(50 - WORLD_BOUNDS.minX, 0.08, 0.08), rail, new THREE.Matrix4().makeTranslation((50 + WORLD_BOUNDS.minX) / 2, 1.1, RIVER_Z - 0.3));

  // ───────────── Calles y banquetas ─────────────
  const roadM = texMat(roadTex(), '#ffffff', 0.92);
  const walkM = texMat(sidewalkTex(), '#ffffff', 0.9);
  const curbM = mat('#bfb8ab', { rough: 0.9 });
  const horiz = ROADS.filter((rd) => rd.seg[1] === rd.seg[3]);
  const vert = ROADS.filter((rd) => rd.seg[0] === rd.seg[2]);
  ROADS.forEach((rd, i) => {
    const [x1, z1, x2, z2] = rd.seg;
    const isH = z1 === z2;
    const len = isH ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
    const g = new THREE.PlaneGeometry(rd.width, len + rd.width);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * (len / 10));
    const m = new THREE.Mesh(g, roadM);
    m.position.set((x1 + x2) / 2, 0.02 + i * 0.002, (z1 + z2) / 2);
    if (isH) m.rotation.y = Math.PI / 2;
    m.receiveShadow = true;
    group.add(m);
    // Banquetas con huecos en los cruces.
    const cross = (isH ? vert : horiz).filter((o) => {
      const [ox1, oz1, ox2, oz2] = o.seg;
      return isH ? ox1 >= Math.min(x1, x2) - 1 && ox1 <= Math.max(x1, x2) + 1 && z1 >= Math.min(oz1, oz2) - 6 && z1 <= Math.max(oz1, oz2) + 6 : oz1 >= Math.min(z1, z2) - 1 && oz1 <= Math.max(z1, z2) + 1 && x1 >= Math.min(ox1, ox2) - 6 && x1 <= Math.max(ox1, ox2) + 6;
    });
    const from = isH ? Math.min(x1, x2) - rd.width / 2 : Math.min(z1, z2) - rd.width / 2;
    const to = isH ? Math.max(x1, x2) + rd.width / 2 : Math.max(z1, z2) + rd.width / 2;
    const gaps = cross.map((o) => [(isH ? o.seg[0] : o.seg[1]) - o.width / 2 - 3, (isH ? o.seg[0] : o.seg[1]) + o.width / 2 + 3]).sort((a, b) => a[0] - b[0]);
    const spans: [number, number][] = [];
    let cur = from;
    for (const [g0, g1] of gaps) {
      if (g0 > cur) spans.push([cur, g0]);
      cur = Math.max(cur, g1);
    }
    if (cur < to) spans.push([cur, to]);
    for (const [a, b] of spans) {
      const L = b - a;
      if (L < 0.5) continue;
      for (const side of [-1, 1]) {
        const off = side * (rd.width / 2 + 1.5);
        const cxw = isH ? (a + b) / 2 : x1 + off;
        const czw = isH ? z1 + off : (a + b) / 2;
        const w = isH ? L : 3;
        const d = isH ? 3 : L;
        const sw = plane(w, d, walkM, cxw, 0.13, czw, [w / 4, d / 4]);
        group.add(sw);
        // Bordillo.
        const kx = isH ? cxw : x1 + side * (rd.width / 2 + 0.08);
        const kz = isH ? z1 + side * (rd.width / 2 + 0.08) : czw;
        batch.add(box(isH ? L : 0.18, 0.14, isH ? 0.18 : L), curbM, new THREE.Matrix4().makeTranslation(kx, 0.06, kz), false);
      }
    }
    // Cruces peatonales (cebra) junto a las intersecciones.
    const zebra = mat('#f1f1f1', { rough: 0.8 });
    for (const [g0, g1] of gaps) {
      for (const edge of [g0 + 1.6, g1 - 1.6]) {
        for (let s = 0; s < 6; s++) {
          const o = -rd.width / 2 + 1 + s * ((rd.width - 2) / 5);
          const mx = isH ? edge : x1 + o;
          const mz = isH ? z1 + o : edge;
          batch.add(box(isH ? 2.2 : 0.6, 0.01, isH ? 0.6 : 2.2), zebra, new THREE.Matrix4().makeTranslation(mx, 0.035, mz), false);
        }
      }
    }
  });

  // ───────────── Plaza del Centro ─────────────
  const pz = plane(46, 40, texMat(plazaTex(), '#ffffff', 0.85), -93, 0.05, 0, [46 / 6, 40 / 6]);
  group.add(pz);
  const k = kiosk();
  k.position.set(-93, 0, 0);
  batch.addObject(k);
  col.addCircle(-93, 0, 6.4);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bx = -93 + Math.cos(a) * 13;
    const bz = Math.sin(a) * 11;
    const bb = bench(i % 2 ? '#e76f51' : '#2a9d8f');
    bb.position.set(bx, 0.05, bz);
    bb.rotation.y = -a - Math.PI / 2;
    batch.addObject(bb);
    col.addCircle(bx, bz, 0.7, -1, 1);
  }
  for (const [x, z] of [
    [-112, -16],
    [-74, -16],
    [-112, 16],
    [-74, 16],
  ]) {
    const p = planter(['#e76f51', '#2a9d8f', '#f4a261', '#e9c46a'][Math.abs(x + z) % 4]);
    p.position.set(x, 0.05, z);
    batch.addObject(p);
    col.addCircle(x, z, 0.9);
  }
  const stall = foodStall('TACOS DOÑA LUPE', '#ef476f');
  stall.position.set(-78, 0.05, 12);
  stall.rotation.y = -Math.PI / 2;
  batch.addObject(stall);
  col.addBox(-79, 10.6, -77, 13.4);
  const stall2 = foodStall('ELOTES Y ESQUITES', '#06d6a0');
  stall2.position.set(-108, 0.05, -12);
  stall2.rotation.y = Math.PI / 2;
  batch.addObject(stall2);
  col.addBox(-109, -13.4, -107, -10.6);

  // ───────────── Edificios ─────────────
  const all = [...LANDMARKS, ...fillerBuildings()];
  const colliders: Collider[] = [];
  for (const b of all) buildBuilding(b, batch, colliders);
  for (const c of colliders) col.addBox(c.minX, c.minZ, c.maxX, c.maxZ);

  // ───────────── Zona industrial y puerto ─────────────
  for (const [x, z, c] of [
    [62, -46, '#f1faee'],
    [78, -46, '#ffd6a5'],
    [94, -46, '#f1faee'],
  ] as [number, number, string][]) {
    const t = storageTank(c);
    t.position.set(x, 0, z);
    batch.addObject(t);
    col.addCircle(x, z, 5.4);
  }
  // Tuberías.
  const pipeM = mat('#adb5bd', { metal: 0.5, rough: 0.4 });
  for (const y of [1.2, 1.8]) {
    const p = mesh(cyl(0.25, 0.25, 40, 10), pipeM, 78, y, -38);
    p.rotation.z = Math.PI / 2;
    batch.addMesh(p);
  }
  // Muelle.
  batch.add(box(78, 1.6, 34), mat('#ced4da', { rough: 0.9 }), new THREE.Matrix4().makeTranslation(92, -0.75, 80));
  const cols = ['#e63946', '#2a9d8f', '#f1c40f', '#457b9d', '#f4a261', '#8338ec'];
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      const stack = 1 + ((i + j) % 3);
      for (let s = 0; s < stack; s++) {
        const c = shippingContainer(cols[(i * 3 + j + s) % cols.length]);
        c.position.set(64 + i * 7, s * 2.6 + 0.05, 62 + j * 3.2);
        batch.addObject(c);
      }
      col.addBox(61 + i * 7, 60.8 + j * 3.2, 67 + i * 7, 63.2 + j * 3.2);
    }
  for (const x of [75, 102]) {
    const cr = crane();
    cr.position.set(x, 0, 88);
    batch.addObject(cr);
    for (const dx of [-4, 4]) for (const dz of [-3, 3]) col.addCircle(x + dx, 88 + dz, 0.6);
  }
  const sh = ship();
  sh.position.set(92, WATER_Y, 112);
  sh.rotation.y = Math.PI / 2;
  batch.addObject(sh);

  // Puente atirantado a lo lejos (inspirado en el puente sobre el Pánuco; estilizado).
  const bridge = new THREE.Group();
  const deckM = mat('#e9ecef');
  bridge.add(mesh(box(14, 1.4, 360), deckM, 0, 28, 0));
  for (const z of [-60, 60]) {
    const towerM = mat('#f1faee');
    const l = mesh(box(1.6, 70, 1.6), towerM, -6, 35, z);
    l.rotation.z = 0.08;
    const rr = mesh(box(1.6, 70, 1.6), towerM, 6, 35, z);
    rr.rotation.z = -0.08;
    bridge.add(l, rr, mesh(box(13, 1.6, 1.6), towerM, 0, 66, z));
    for (let i = 1; i <= 10; i++) {
      for (const s of [-1, 1]) {
        const a = new THREE.Vector3(0, 64, z);
        const b2 = new THREE.Vector3(0, 28.7, z + s * i * 9);
        const len = a.distanceTo(b2);
        const c = mesh(cyl(0.08, 0.08, len, 4), mat('#ff7a3d'), 0, 0, 0, false);
        c.position.copy(a).add(b2).multiplyScalar(0.5);
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b2.clone().sub(a).normalize());
        bridge.add(c);
      }
    }
  }
  for (const z of [-150, -100, 100, 150]) bridge.add(mesh(cyl(1.4, 1.8, 30, 10), deckM, 0, 13, z));
  bridge.position.set(-60, 0, 290);
  batch.addObject(bridge);

  // ───────────── Playa ─────────────
  for (let i = 0; i < 8; i++) {
    const p = palapa();
    const z = -95 + i * 15;
    p.position.set(114, cityGround(114, z), z);
    batch.addObject(p);
    col.addCircle(114, z, 0.25);
  }
  // Escollera (piedras hacia el mar).
  for (let i = 0; i < 46; i++) {
    const x = 118 + i * 1.5;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, -0.6 + r() * 0.3, -70 + (r() - 0.5) * 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(r(), r(), r())), new THREE.Vector3(1.6, 1.2 + r() * 0.6, 1.6));
    batch.add(new THREE.IcosahedronGeometry(1, 0), stone, m);
  }
  for (const [x, z, c] of [
    [140, -30, '#ffffff'],
    [150, 10, '#ffd166'],
    [136, 30, '#ef476f'],
  ] as [number, number, string][]) {
    const bt = boat(c);
    bt.position.set(x, WATER_Y, z);
    bt.rotation.y = r() * 6;
    group.add(bt);
  }
  // Torre de salvavidas.
  const tower = new THREE.Group();
  for (const [dx, dz] of [
    [-0.8, -0.8],
    [0.8, -0.8],
    [-0.8, 0.8],
    [0.8, 0.8],
  ])
    tower.add(mesh(cyl(0.08, 0.08, 2.6, 6), mat('#ffffff'), dx, 1.3, dz));
  tower.add(mesh(rbox(2.2, 1.4, 2.2, 0.1), mat('#e63946'), 0, 3.3, 0));
  tower.add(mesh(new THREE.ConeGeometry(1.8, 0.8, 4), mat('#ffd166'), 0, 4.4, 0).rotateY(Math.PI / 4));
  tower.position.set(116, cityGround(116, -40), -40);
  batch.addObject(tower);
  col.addCircle(116, -40, 1.3);

  // ───────────── Mobiliario urbano ─────────────
  const lamps: [number, number, number][] = [];
  for (let x = -54; x < 100; x += 18) {
    lamps.push([x, -7.6, 0]);
    lamps.push([x + 9, 7.6, Math.PI]);
  }
  for (let x = -54; x < 46; x += 22) lamps.push([x, -43.6, 0]);
  for (let z = -56; z < 44; z += 20) lamps.push([102.4, z, Math.PI / 2]);
  for (const [x, z] of [
    [-115, -19],
    [-71, -19],
    [-115, 19],
    [-71, 19],
  ])
    lamps.push([x, z, 0]);
  for (const [x, z, ry] of lamps) {
    const l = lampPost();
    l.position.set(x, 0.12, z);
    l.rotation.y = ry + Math.PI / 2;
    batch.addObject(l);
    col.addCircle(x, z, 0.2);
    const pool = lightPool(4.5);
    const dir = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry + Math.PI / 2);
    pool.position.set(x + dir.x, 0.15, z + dir.z);
    group.add(pool);
    lightPools.push(pool);
  }
  for (let x = -50; x < 100; x += 33) {
    const t = trashBin();
    t.position.set(x + 4, 0.12, -8);
    batch.addObject(t);
    col.addCircle(x + 4, -8, 0.32);
  }
  const bs = busStop();
  bs.position.set(4, 0.12, -8.2);
  batch.addObject(bs);
  col.addBox(2.2, -9, 5.8, -8.4);

  // Autos estacionados (decorativos, con colisión).
  const parked: [number, number, number, string][] = [
    [-40, 4.2, -Math.PI / 2, '#118ab2'],
    [12, -4.2, Math.PI / 2, '#ffd166'],
    [60, 4.2, -Math.PI / 2, '#ef476f'],
    [-20, -44.5, Math.PI / 2, '#06d6a0'],
    [10, -51.5, -Math.PI / 2, '#8338ec'],
    [-35, -51.5, -Math.PI / 2, '#f78c6b'],
  ];
  for (const [x, z, ry, c] of parked) {
    const car = buildCar(c);
    car.root.position.set(x, 0, z);
    car.root.rotation.y = ry;
    batch.addObject(car.root);
    const along = Math.abs(Math.sin(ry)) > 0.5;
    col.addBox(x - (along ? 1.9 : 0.9), z - (along ? 0.9 : 1.9), x + (along ? 1.9 : 0.9), z + (along ? 0.9 : 1.9), 0, 1.5);
  }

  // ───────────── Vegetación (instanciada) ─────────────
  const palmSpots: [number, number][] = [];
  for (let x = -50; x < 100; x += 13) {
    if (Math.abs(x - -24) < 5 || Math.abs(x - -26) < 4 || Math.abs(x - 8) < 3 || Math.abs(x - 30) < 3) continue;
    palmSpots.push([x + 4.5, -8.4], [x - 2, 8.4]);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    palmSpots.push([-93 + Math.cos(a) * 18.5, Math.sin(a) * 15.5]);
  }
  for (let z = -100; z < 40; z += 9) palmSpots.push([109 + (r() - 0.5) * 3, z + r() * 3]);
  for (let x = -110; x < 40; x += 16) palmSpots.push([x, 92]);
  const palmVariants = [palmGeometries(1), palmGeometries(2), palmGeometries(3)];
  const palmMats = palmVariants.map(() => [] as THREE.Matrix4[]);
  palmSpots.forEach(([x, z], i) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, cityGround(x, z), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2), new THREE.Vector3(1, 0.9 + r() * 0.25, 1));
    palmMats[i % 3].push(m);
    col.addCircle(x, z, 0.3);
  });
  palmVariants.forEach((v, i) => {
    group.add(instanced(v.trunk, NATURE_MATS.palmTrunk(), palmMats[i]));
    group.add(instanced(v.leaves, NATURE_MATS.palmLeaf(), palmMats[i]));
    group.add(instanced(v.coco, NATURE_MATS.coco(), palmMats[i], false));
  });

  const treeSpots: [number, number][] = [];
  for (let i = 0; i < 50; i++) {
    const a = r() * Math.PI * 2;
    const d = 1.25 + r() * 0.6;
    const x = LAGOON.x + Math.cos(a) * LAGOON.rx * d;
    const z = LAGOON.z + Math.sin(a) * LAGOON.rz * d;
    if (x > -66 || z < WORLD_BOUNDS.minZ + 4 || z > -40) continue;
    treeSpots.push([x, z]);
  }
  for (let x = -54; x < 44; x += 10) treeSpots.push([x + r() * 3, -70 - r() * 6]);
  for (let x = -50; x < 44; x += 12) treeSpots.push([x + r() * 2, -98 + r() * 4]);
  const treeVariants = [treeGeometries(1), treeGeometries(2)];
  const crownColors = ['#5cb85c', '#7bc96f'];
  const treeMats = treeVariants.map(() => [] as THREE.Matrix4[]);
  treeSpots.forEach(([x, z], i) => {
    treeMats[i % 2].push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(1, 1, 1).multiplyScalar(0.85 + r() * 0.4)));
    col.addCircle(x, z, 0.35);
  });
  treeVariants.forEach((v, i) => {
    group.add(instanced(v.trunk, NATURE_MATS.treeTrunk(), treeMats[i]));
    group.add(instanced(v.crown, NATURE_MATS.crown(crownColors[i]), treeMats[i]));
  });
  // Arbustos y flores frente a las casas.
  const bushM: THREE.Matrix4[] = [];
  const flowerM: THREE.Matrix4[] = [];
  for (const b of all) {
    if (b.style !== 'house' && b.style !== 'clinic' && b.style !== 'restaurant') continue;
    const front = b.face === 's' ? 1 : -1;
    for (const s of [-1, 1]) {
      const x = b.x + s * (b.w / 2 - 1);
      const z = b.z + front * (b.d / 2 + 1);
      bushM.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(0.9, 0.8, 0.9)));
      flowerM.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.3, 0.8, z + 0.2), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
    }
  }
  group.add(instanced(bushGeometry(3), NATURE_MATS.bush(), bushM));
  group.add(instanced(new THREE.IcosahedronGeometry(0.22, 0), mat('#ff4d8d', { flat: true }), flowerM, false));

  // Pasto en jardines de la colonia y el parque.
  const lawn = new THREE.MeshStandardMaterial({ map: grassTex(), color: '#b5e48c', roughness: 1 });
  group.add(plane(100, 26, lawn, -6, 0.025, -77, [25, 6.5]));

  group.add(batch.build());
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== water) o.receiveShadow = true;
  });
  return { group, collision: col, water, lightPools, buildings: all };
}

/** Pequeña esfera decorativa reutilizable (evita importar en otros módulos). */
export const decoSphere = (c: string) => mesh(sphere(0.2, 8, 6), mat(c));
export { rbox };
