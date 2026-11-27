import * as THREE from 'three';
import { COCINA } from '../../core/scenes/cocina';
import { TALLER } from '../../core/scenes/taller';
import { box, cyl, mesh, rbox, sphere, StaticBatcher } from '../art/geo';
import { glowMat, mat } from '../art/materials';
import { papelPicadoTex, signTex, tileTex, woodTex } from '../art/textures';
import { Character, LOOKS } from '../models/character';
import { baseCabinet, pot } from '../models/propsKitchen';
import { compressor, magTray, twoPostLift, workbench } from '../models/propsShop';
import { CollisionWorld } from './Collision';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { applyEnvironment, pbrMaterial, placeModel } from '../art/assets';

export interface InteriorBuild {
  id: string;
  scene: THREE.Scene;
  collision: CollisionWorld;
  anchors: Record<string, THREE.Object3D>;
  spawn: { p: [number, number, number]; yaw: number };
  update?(dt: number, t: number): void;
  ambience: string;
}

export function shell(
  scene: THREE.Scene,
  col: CollisionWorld,
  size: { w: number; d: number; h: number },
  floorMat: THREE.Material,
  wallColor: string,
  doorW: number,
  opts: { trim?: string; ceiling?: string } = {},
): StaticBatcher {
  const b = new StaticBatcher();
  const { w, d, h } = size;
  const fl = new THREE.PlaneGeometry(w, d);
  fl.rotateX(-Math.PI / 2);
  const uv = fl.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 3), uv.getY(i) * (d / 3));
  const floor = new THREE.Mesh(fl, floorMat);
  floor.receiveShadow = true;
  scene.add(floor);
  const wallM = mat(wallColor, { rough: 0.9 });
  const T = 0.3;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => b.add(geo, m, new THREE.Matrix4().makeTranslation(x, y, z));
  add(box(w + 2 * T, h, T), wallM, 0, h / 2, -d / 2 - T / 2);
  add(box(T, h, d), wallM, -w / 2 - T / 2, h / 2, 0);
  add(box(T, h, d), wallM, w / 2 + T / 2, h / 2, 0);
  const side = (w - doorW) / 2;
  add(box(side, h, T), wallM, -w / 2 + side / 2, h / 2, d / 2 + T / 2);
  add(box(side, h, T), wallM, w / 2 - side / 2, h / 2, d / 2 + T / 2);
  add(box(doorW, h - 2.8, T), wallM, 0, 2.8 + (h - 2.8) / 2, d / 2 + T / 2);
  // Zoclo.
  const trim = mat(opts.trim ?? '#2b2d42');
  add(box(w, 0.12, 0.04), trim, 0, 0.06, -d / 2 + 0.02);
  add(box(0.04, 0.12, d), trim, -w / 2 + 0.02, 0.06, 0);
  add(box(0.04, 0.12, d), trim, w / 2 - 0.02, 0.06, 0);
  // Techo.
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w + 1, d + 1), mat(opts.ceiling ?? '#f1f1f1', { rough: 1, side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h;
  scene.add(ceil);
  col.addBox(-w / 2 - 1, -d / 2 - 1, w / 2 + 1, -d / 2);
  col.addBox(-w / 2 - 1, -d / 2 - 1, -w / 2, d / 2 + 1);
  col.addBox(w / 2, -d / 2 - 1, w / 2 + 1, d / 2 + 1);
  col.addBox(-w / 2 - 1, d / 2, -doorW / 2, d / 2 + 1);
  col.addBox(doorW / 2, d / 2, w / 2 + 1, d / 2 + 1);
  col.addBox(-w / 2, -d / 2, w / 2, d / 2, h, h + 2); // techo (para la cámara)
  // Exterior visible por la puerta: un plano brillante de "calle".
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(doorW + 2, 3.2), new THREE.MeshBasicMaterial({ color: '#cfe9ff' }));
  outside.position.set(0, 1.6, d / 2 + 1.2);
  outside.rotation.y = Math.PI;
  scene.add(outside);
  col.bounds = { minX: -w / 2 + 0.3, maxX: w / 2 - 0.3, minZ: -d / 2 + 0.3, maxZ: d / 2 + 0.2 };
  col.camBounds = { minX: -w / 2 + 0.25, maxX: w / 2 - 0.25, minZ: -d / 2 + 0.25, maxZ: d / 2 - 0.25, maxY: h - 0.2 };
  return b;
}

export function lights(scene: THREE.Scene, size: { w: number; d: number; h: number }, warm: string, keyI: number, points: [number, number, number][], pointI: number, hemiSky = '#fff1e0', hemiGround = '#6b5b4b'): void {
  scene.add(new THREE.HemisphereLight(hemiSky, hemiGround, 1.05));
  const key = new THREE.DirectionalLight(warm, keyI);
  key.position.set(size.w * 0.15, size.h * 2.2, size.d * 0.35);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const c = key.shadow.camera;
  c.left = -size.w / 2 - 1;
  c.right = size.w / 2 + 1;
  c.top = size.d / 2 + 1;
  c.bottom = -size.d / 2 - 1;
  c.near = 0.5;
  c.far = size.h * 4;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);
  for (const [x, y, z] of points) {
    const p = new THREE.PointLight(warm, pointI, 9, 2);
    p.position.set(x, y, z);
    scene.add(p);
  }
}

// ───────────────────────────── TALLER ─────────────────────────────

export function buildTaller(): InteriorBuild {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1c1f24');
  const col = new CollisionWorld();
  const S = TALLER.size;
  // Piso de concreto real (PBR) y muros de yeso pintado; iluminación indirecta de un taller real (HDRI).
  const floorM = pbrMaterial('garage_floor', [S.w / 2.5, S.d / 2.5], { envIntensity: 0.8 });
  const b = shell(scene, col, S, floorM, '#d9dde2', 8, { ceiling: '#8d939b', trim: '#3d4249' });
  applyEnvironment(scene, 'autoshop_01', 0.55);
  const wallM = pbrMaterial('painted_plaster_wall', [6, 2], { color: '#e6e9ed', normalScale: 0.6 });
  const M = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
  // Revestimiento de muros con textura real y zoclo gris oscuro de 1.2 m (lavable, típico de taller).
  const wallPanel = (w: number, x: number, z: number, ry: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, S.h - 1.2), wallM);
    p.position.set(x, 1.2 + (S.h - 1.2) / 2, z);
    p.rotation.y = ry;
    p.receiveShadow = true;
    scene.add(p);
    const low = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.2), new THREE.MeshStandardMaterial({ color: '#3d4249', roughness: 0.55, metalness: 0.1 }));
    low.position.set(x, 0.6, z);
    low.rotation.y = ry;
    low.receiveShadow = true;
    scene.add(low);
  };
  wallPanel(S.w, 0, -S.d / 2 + 0.01, 0);
  wallPanel(S.d, -S.w / 2 + 0.01, 0, Math.PI / 2);
  wallPanel(S.d, S.w / 2 - 0.01, 0, -Math.PI / 2);
  const yellow = new THREE.MeshStandardMaterial({ color: '#f2c94c', roughness: 0.6 });
  const C = TALLER.car.p;
  // Marcas de bahía pintadas en el piso.
  const line = (w: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), yellow);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.004, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  for (const s of [-1, 1]) line(0.1, 6.2, C[0] + s * 1.9, C[2]);
  line(3.9, 0.1, C[0], C[2] - 3.05);
  line(3.9, 0.1, C[0], C[2] + 3.05);
  for (const s of [-1, 1]) line(0.1, 6.2, 4 + s * 1.75, -0.5);
  // Portón de lámina enrollable, medio abierto, con la luz de la calle entrando.
  const door = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.9), pbrMaterial('corrugated_iron', [4, 0.5], { color: '#c9d0d8' }));
  door.position.set(0, 2.35, S.d / 2 + 0.05);
  door.rotation.y = Math.PI;
  scene.add(door);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.MeshBasicMaterial).isMeshBasicMaterial && m.position.z > S.d / 2) (m.material as THREE.MeshBasicMaterial).color.set('#fff4dc');
  });
  const daylight = new THREE.SpotLight('#fff1d6', 25, 14, 0.9, 0.6, 1.5);
  daylight.position.set(0, 2.4, S.d / 2 + 1);
  daylight.target.position.set(0, 0, S.d / 2 - 4);
  scene.add(daylight, daylight.target);
  // Vigas del techo.
  const beam = new THREE.MeshStandardMaterial({ color: '#4a5059', roughness: 0.5, metalness: 0.6 });
  for (let i = -2; i <= 2; i++) b.add(box(0.2, 0.35, S.d), beam, M(i * 4, S.h - 0.2, 0));

  // Equipamiento fotoescaneado (Poly Haven, CC0).
  const props = new THREE.Group();
  scene.add(props);
  const wb = workbench();
  wb.position.set(8.2, 0, -1.5);
  wb.rotation.y = -Math.PI / 2;
  b.addObject(wb);
  col.addBox(7.7, -2.8, 9, -0.2, 0, 1.1);
  placeModel(props, 'metal_tool_chest', 8.25, 1.15, -2.2, -Math.PI / 2);
  placeModel(props, 'metal_toolbox', 8.3, 1.08, -0.8, -Math.PI / 2 - 0.3);
  placeModel(props, 'combination_wrench', 8.0, 1.07, -1.4, 0.4);
  placeModel(props, 'ratchet_wrench', 8.1, 1.09, -1.1, 0, 1).rotation.z = Math.PI / 2;
  placeModel(props, 'measuring_tape_01', 8.0, 1.06, -0.4, 1.2);
  placeModel(props, 'garden_gloves_01', 8.05, 1.06, -2.6, 0.5);
  // Estantería metálica con cajas, latas de aceite y cajas plásticas.
  for (const [x, z, ry] of [
    [-6.4, -6.0, 0],
    [-8.85, -3.9, Math.PI / 2],
  ] as [number, number, number][]) {
    placeModel(props, 'steel_frame_shelves_01', x, 0, z, ry, 0.1);
    const along = (d: number) => (ry === 0 ? [x + d, z] : [x, z + d]);
    const [ax, az] = along(-0.3);
    placeModel(props, 'cardboard_box_01', ax, 0.62, az, ry + 0.1);
    const [bx, bz] = along(0.25);
    placeModel(props, 'oil_tin', bx, 1.02, bz, ry);
    const [cx, cz] = along(0.38);
    placeModel(props, 'oil_tin', cx, 1.02, cz, ry + 0.4);
    const [dx, dz] = along(-0.2);
    placeModel(props, 'plastic_crate_01', dx, 1.4, dz, ry + Math.PI / 2);
    col.addBox(Math.min(x - 0.6, x - 0.3), Math.min(z - 0.3, z - 0.6), Math.max(x + 0.6, x + 0.3), Math.max(z + 0.3, z + 0.6));
  }
  // Llantas usadas apiladas, tambos de aceite y bidones.
  for (let i = 0; i < 4; i++) {
    const t = placeModel(props, 'old_tyre', 7.6, 0.08 + i * 0.16, -5.4, 0);
    t.rotation.x = Math.PI / 2;
    t.rotation.z = i * 0.7;
  }
  col.addCircle(7.6, -5.4, 0.4);
  for (let i = 0; i < 2; i++) {
    const t = placeModel(props, 'old_tyre', 6.75, 0.08 + i * 0.16, -5.6, 0);
    t.rotation.x = Math.PI / 2;
  }
  col.addCircle(6.75, -5.6, 0.4);
  for (const [x, z] of [
    [8.3, 1.2],
    [8.3, 1.85],
  ]) {
    placeModel(props, 'Barrel_01', x, 0, z, x * z);
    col.addCircle(x, z, 0.32);
  }
  placeModel(props, 'metal_jerrycan', 8.5, 0, 2.5, -Math.PI / 2);
  placeModel(props, 'small_oil_can_01', 8.1, 0.89, 1.2, 0.3);
  placeModel(props, 'lubricant_spray', 8.15, 1.07, -0.2, 0);
  placeModel(props, 'hand_truck', -8.6, 0, 1.8, Math.PI / 2 + 0.3);
  col.addCircle(-8.6, 1.8, 0.35);
  placeModel(props, 'industrial_storage_cart', -8.35, 0, -0.2, Math.PI / 2);
  col.addBox(-8.95, -1.0, -7.8, 0.6);
  placeModel(props, 'korean_fire_extinguisher_01', -S.w / 2 + 0.25, 0, 4.6, Math.PI / 2);
  placeModel(props, 'korean_fire_extinguisher_01', S.w / 2 - 0.25, 0, 4.6, -Math.PI / 2);
  const cp = compressor();
  cp.position.set(-8.2, 0, 3.6);
  cp.rotation.y = Math.PI / 2;
  b.addObject(cp);
  col.addBox(-8.8, 3, -7.6, 4.2);
  const lift = twoPostLift();
  lift.position.set(4, 0, -0.5);
  b.addObject(lift);
  col.addCircle(2.4, -0.5, 0.35);
  col.addCircle(5.6, -0.5, 0.35);
  // Luminarias fluorescentes reales con luz de área (iluminación uniforme y suave, como en un taller).
  RectAreaLightUniformsLib.init();
  for (const [x, z] of [
    [-3.2, -2.2],
    [-3.2, 2.2],
    [4, -2.2],
    [4, 2.2],
  ]) {
    placeModel(props, 'mounted_fluorescent_lights', x, S.h - 0.45, z, Math.PI / 2, 1.8, 'mounted_fluorescent_lights_d');
    const ra = new THREE.RectAreaLight('#f4f8ff', 6, 1.6, 0.25);
    ra.position.set(x, S.h - 0.5, z);
    ra.lookAt(x, 0, z);
    scene.add(ra);
  }
  // Letreros.
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), new THREE.MeshStandardMaterial({ map: signTex('TALLER MECÁNICO VITA', '#264653'), emissive: '#ffffff', emissiveMap: signTex('TALLER MECÁNICO VITA', '#264653'), emissiveIntensity: 0.15 }));
  logo.position.set(-3.2, 3.6, -S.d / 2 + 0.03);
  scene.add(logo);
  const safety = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.45), new THREE.MeshStandardMaterial({ map: signTex('SEGURIDAD ANTE TODO', '#c1121f') }));
  safety.position.set(-S.w / 2 + 0.03, 2.6, 2);
  safety.rotation.y = Math.PI / 2;
  scene.add(safety);
  // Colisión del auto didáctico, instructor y tablero de herramientas.
  col.addBox(C[0] - 0.92, C[2] - 2.05, C[0] + 0.92, C[2] + 2.05, 0, 1.5);
  col.addCircle(0.6, 1.2, 0.35);
  col.addBox(-S.w / 2, -3.5, -S.w / 2 + 0.4, -0.9, 0, 2.2);
  // Bahía 2: banco de motor, estante de refacciones y estación de bicicletas.
  col.addCircle(4.2, -4.3, 0.6);
  col.addBox(0.55, -6.3, 2.25, -5.65);
  col.addBox(2.0, 3.85, 3.25, 4.55);
  col.addCircle(1.5, 3.0, 0.4);
  col.addBox(3.6, 5.0, 4.6, 5.6);
  const bay2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshStandardMaterial({ map: signTex('BAHÍA 2 · MOTORES Y BICIS', '#c1121f') }));
  bay2.position.set(4.2, 2.6, -S.d / 2 + 0.03);
  scene.add(bay2);
  scene.add(b.build());

  // Charola magnética (ancla de birlos retirados).
  const tray = magTray();
  tray.position.set(C[0] - 1.25, 0.01, C[2] - 1.7);
  scene.add(tray);

  // Luz principal con sombras suaves (simula la luz del portón abierto) y relleno tenue.
  scene.add(new THREE.HemisphereLight('#e8eef7', '#4a4540', 0.35));
  const key = new THREE.DirectionalLight('#fff4e6', 1.6);
  key.position.set(2, 9, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -S.w / 2 - 1;
  sc.right = S.w / 2 + 1;
  sc.top = S.d / 2 + 1;
  sc.bottom = -S.d / 2 - 1;
  sc.far = 30;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  scene.add(key, key.target);

  // Mecánico ayudante trabajando en la bahía 2 (ambientación).
  const helper = new Character({ ...LOOKS.neto, top: '#2a6f97', outfit: 'coverall', hairStyle: 'cap' });
  helper.root.position.set(5.3, 0, 1.8);
  helper.root.rotation.y = -2.2;
  scene.add(helper.root);
  col.addCircle(5.3, 1.8, 0.35);
  return {
    id: 'taller',
    scene,
    collision: col,
    anchors: { __tray_hub_fl: tray },
    spawn: TALLER.spawn,
    ambience: 'workshop',
    update(dt) {
      helper.setPose('use');
      helper.update(dt);
    },
  };
}

// ───────────────────────────── COCINA ─────────────────────────────

export function buildCocina(): InteriorBuild {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#3a2f2a');
  const col = new CollisionWorld();
  const S = COCINA.size;
  const b = shell(scene, col, S, new THREE.MeshStandardMaterial({ map: tileTex('#f4e1c1', '#e7c9a0'), roughness: 0.55 }), '#fff3e0', 2.2, { trim: '#8d5524', ceiling: '#fdf0d5' });
  const M = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
  const bz = COCINA.backZ;

  // Azulejo de talavera estilizado en el salpicadero.
  const tal = tileTex('#ffffff', '#3a86ff');
  const backsplash = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 0.9), new THREE.MeshStandardMaterial({ map: tal, roughness: 0.3 }));
  (backsplash.material as THREE.MeshStandardMaterial).map!.repeat.set(16, 1.5);
  backsplash.position.set(-0.4, 1.4, bz + 0.01);
  scene.add(backsplash);
  // Muro de color con franja.
  b.add(box(S.w, 0.25, 0.02), mat('#e76f51'), M(0, 2.2, bz + 0.012), false);

  // Muebles bajos (no interactivos) que completan la cocina integral.
  const runs: [number, number][] = [
    [-5.05, 1.7],
    [-1.39, 3.22],
    [1.315, 0.67],
    [3.06, 1.22],
  ];
  for (const [x, w] of runs) {
    const c = baseCabinet(w);
    c.position.set(x, 0, bz + 0.33);
    b.addObject(c);
  }
  col.addBox(-6.3, bz, 4.6, bz + 0.68, 0, 0.95);
  // Campana sobre la estufa.
  b.add(rbox(0.9, 0.35, 0.55, 0.05), mat('#adb5bd', { metal: 0.7, rough: 0.3 }), M(COCINA.stove.x, 2.05, bz + 0.3));
  b.add(box(0.3, 0.9, 0.3), mat('#adb5bd', { metal: 0.7, rough: 0.3 }), M(COCINA.stove.x, 2.65, bz + 0.18));
  // Repisas con frascos.
  const shelfM = mat('#a47148');
  for (const y of [1.95, 2.45]) b.add(rbox(1.6, 0.05, 0.28, 0.02), shelfM, M(-4.6, y, bz + 0.15));
  const jarCols = ['#e63946', '#ffd166', '#52b788', '#f4a261', '#8338ec'];
  for (let i = 0; i < 10; i++) {
    const j = new THREE.Group();
    j.add(mesh(cyl(0.06, 0.06, 0.16, 12), mat('#ffffff', { transparent: true, opacity: 0.5, rough: 0.1 }), 0, 0.08, 0));
    j.add(mesh(cyl(0.055, 0.055, 0.1, 12), mat(jarCols[i % 5]), 0, 0.055, 0));
    j.add(mesh(cyl(0.062, 0.062, 0.03, 12), mat('#8d5524'), 0, 0.17, 0));
    j.position.set(-5.25 + (i % 5) * 0.32, i < 5 ? 1.98 : 2.48, bz + 0.15);
    b.addObject(j);
  }
  // Isla.
  const I = COCINA.island;
  b.add(rbox(I.w, 0.86, I.d, 0.03), mat('#e76f51', { rough: 0.6 }), M(I.x, 0.43, I.z));
  b.add(rbox(I.w + 0.1, 0.06, I.d + 0.1, 0.02), mat('#f1e9da', { rough: 0.35 }), M(I.x, 0.89, I.z));
  col.addBox(I.x - I.w / 2 - 0.05, I.z - I.d / 2 - 0.05, I.x + I.w / 2 + 0.05, I.z + I.d / 2 + 0.05, 0, 0.95);
  for (const x of [-0.8, 0, 0.8]) {
    const stool = new THREE.Group();
    stool.add(mesh(cyl(0.18, 0.18, 0.06, 14), mat('#264653'), 0, 0.7, 0));
    stool.add(mesh(cyl(0.03, 0.04, 0.68, 8), mat('#adb5bd', { metal: 0.7 }), 0, 0.34, 0));
    stool.add(mesh(cyl(0.2, 0.2, 0.03, 14), mat('#adb5bd', { metal: 0.7 }), 0, 0.015, 0));
    stool.position.set(x, 0, I.z + 0.95);
    b.addObject(stool);
    col.addCircle(x, I.z + 0.95, 0.2, 0, 0.75);
  }
  // Mesa del comedor con mantel y sillas.
  const table = new THREE.Group();
  table.add(mesh(rbox(1.6, 0.06, 0.9, 0.02), mat('#a47148'), 0, 0.76, 0));
  table.add(mesh(rbox(1.62, 0.02, 0.92, 0.01), mat('#ff99c8'), 0, 0.8, 0, false));
  for (const [x, z] of [
    [-0.7, -0.38],
    [0.7, -0.38],
    [-0.7, 0.38],
    [0.7, 0.38],
  ])
    table.add(mesh(box(0.06, 0.76, 0.06), mat('#7f5539'), x, 0.38, z));
  table.add(mesh(cyl(0.08, 0.06, 0.2, 10), mat('#3a86ff'), 0, 0.9, 0));
  table.add(mesh(sphere(0.12, 10, 8), mat('#ff006e', { flat: true }), 0, 1.06, 0));
  table.position.set(-4.4, 0, 2.6);
  b.addObject(table);
  col.addBox(-5.3, 2.1, -3.5, 3.1, 0, 0.85);
  // Planta.
  const plant = new THREE.Group();
  plant.add(mesh(cyl(0.22, 0.18, 0.45, 12), mat('#c65d3b'), 0, 0.22, 0));
  for (let i = 0; i < 6; i++) plant.add(mesh(sphere(0.22, 8, 6), mat('#40916c', { flat: true }), Math.cos(i) * 0.15, 0.6 + (i % 3) * 0.15, Math.sin(i) * 0.15));
  plant.position.set(5.8, 0, 3.8);
  b.addObject(plant);
  col.addCircle(5.8, 3.8, 0.3);
  // Ollas colgadas decorativas.
  for (let i = 0; i < 3; i++) {
    const p = pot();
    p.position.set(2.8 + i * 0.3, 1.75, bz + 0.12);
    p.scale.setScalar(0.8);
    b.addObject(p);
  }
  scene.add(b.build());

  // Papel picado del techo.
  const pp = new THREE.MeshStandardMaterial({ map: papelPicadoTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(S.w - 1, 0.4), pp);
    p.position.set(0, S.h - 0.45, -2.5 + i * 2.5);
    scene.add(p);
  }
  // Lámparas colgantes.
  for (const x of [-0.8, 0.8]) {
    const lamp = new THREE.Group();
    lamp.add(mesh(cyl(0.005, 0.005, 1.1, 4), mat('#222'), 0, 0.55, 0, false));
    lamp.add(mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e76f51', { side: THREE.DoubleSide }), 0, 0, 0));
    lamp.add(mesh(sphere(0.08, 10, 8), glowMat('#fff3c4', 2), 0, -0.02, 0, false));
    lamp.position.set(x, S.h - 1.1, I.z);
    scene.add(lamp);
  }
  // Letrero.
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.64), new THREE.MeshStandardMaterial({ map: signTex('COCINA ESCUELA LA JAIBA', '#e76f51') }));
  logo.position.set(-3, 2.85, S.d / 2 - 0.02);
  logo.rotation.y = Math.PI;
  scene.add(logo);
  // Ventana con vista al exterior.
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshBasicMaterial({ color: '#bde0fe' }));
  win.position.set(S.w / 2 - 0.02, 1.8, 0.8);
  win.rotation.y = -Math.PI / 2;
  scene.add(win);
  const frame = mesh(rbox(0.08, 1.45, 2.55, 0.03), mat('#8d5524'), S.w / 2 - 0.03, 1.8, 0.8, false);
  scene.add(frame);
  // Doña Chela: colisión.
  col.addCircle(3.0, 0.9, 0.35);
  col.addBox(3.6, -4.6, 4.6, -3.6, 0, 2); // refrigerador

  const wood = woodTex('#c08552');
  void wood;
  lights(scene, S, '#ffe6c7', 1.25, [
    [-0.8, S.h - 1.2, I.z],
    [0.8, S.h - 1.2, I.z],
    [-3.5, S.h - 0.3, -3.5],
    [2.5, S.h - 0.3, -3.5],
  ], 5, '#fff4e0', '#7a5c45');
  return { id: 'cocina', scene, collision: col, anchors: {}, spawn: COCINA.spawn, ambience: 'kitchen' };
}
