/**
 * Interiores de las experiencias adicionales. Cada uno usa el mismo armazón (muros,
 * piso, techo, colisiones) y agrega ambientación estática fusionada en pocos lotes.
 */
import * as THREE from 'three';
import { SCENES } from '../../core/scenes/extra';
import { box, cyl, mesh, rbox, sphere } from '../art/geo';
import { glowMat, mat } from '../art/materials';
import { concreteTex, signTex, tileTex, woodTex } from '../art/textures';
import { burntOutlet, gondola, labBench, officeChair, rod, textBoard, vanity } from '../models/propsExtra';
import { CollisionWorld } from './Collision';
import { lights, shell, type InteriorBuild } from './interiors';

const M = (x: number, y: number, z: number, ry = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));

function sign(scene: THREE.Scene, text: string, bg: string, w: number, x: number, y: number, z: number, ry = 0, glow = 0.2): void {
  const t = signTex(text, bg);
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: glow });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.1875), m);
  p.position.set(x, y, z);
  p.rotation.y = ry;
  scene.add(p);
}

function plant(x: number, z: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.2 * s, 0.16 * s, 0.4 * s, 12), mat('#c65d3b'), 0, 0.2 * s, 0));
  for (let i = 0; i < 6; i++) g.add(mesh(sphere(0.2 * s, 8, 6), mat('#40916c', { flat: true }), Math.cos(i) * 0.14 * s, (0.55 + (i % 3) * 0.14) * s, Math.sin(i) * 0.14 * s));
  g.position.set(x, 0, z);
  return g;
}

function windowPane(scene: THREE.Scene, x: number, y: number, z: number, w: number, h: number, ry: number, frame = '#8d5524'): void {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#bde0fe' }));
  p.position.set(x, y, z);
  p.rotation.y = ry;
  scene.add(p);
  const f = mesh(rbox(w + 0.12, h + 0.12, 0.05, 0.02), mat(frame), x, y, z, false);
  f.rotation.y = ry;
  f.position.add(new THREE.Vector3(0, 0, 0).set(-Math.sin(ry) * 0.02, 0, -Math.cos(ry) * 0.02));
  scene.add(f);
}

function base(id: string, bg: string, floor: THREE.Material, wall: string, doorW: number, opts: { trim?: string; ceiling?: string } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  const col = new CollisionWorld();
  const S = SCENES[id].size;
  const b = shell(scene, col, S, floor, wall, doorW, opts);
  return { scene, col, S, b };
}

// ─────────────────────────────── CASA ───────────────────────────────

export function buildCasa(): InteriorBuild {
  const { scene, col, S, b } = base('casa', '#3a2f2a', new THREE.MeshStandardMaterial({ map: woodTex('#c08552'), roughness: 0.7 }), '#ffe5d9', 2.2, { trim: '#8d5524', ceiling: '#fff8f0' });
  // Baño: piso de azulejo y lavabo.
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), new THREE.MeshStandardMaterial({ map: tileTex('#e0fbfc', '#c2dfe3'), roughness: 0.4 }));
  tile.rotation.x = -Math.PI / 2;
  tile.position.set(-3.6, 0.005, -3.3);
  scene.add(tile);
  const v = vanity();
  v.position.set(-3, 0, -3.95);
  b.addObject(v);
  col.addBox(-3.6, -4.5, -2.4, -3.65, 0, 0.9);
  b.add(box(0.06, 2.2, 2.4), mat('#a8dadc'), M(-1.8, 1.1, -3.3)); // mampara del baño
  col.addBox(-1.85, -4.5, -1.75, -2.1);
  // Sala: sillón, mesa de centro, tapete, librero.
  const sofaM = mat('#5e60ce', { rough: 0.8 });
  b.add(rbox(2.2, 0.45, 0.9, 0.12), sofaM, M(2.8, 0.35, 3.0));
  b.add(rbox(2.2, 0.6, 0.25, 0.1), sofaM, M(2.8, 0.75, 3.4));
  col.addBox(1.7, 2.55, 3.9, 3.55);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), mat('#ffb703', { rough: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(2.8, 0.006, 1.6);
  scene.add(rug);
  b.add(rbox(1.0, 0.06, 0.6, 0.02), mat('#a47148'), M(2.8, 0.42, 1.6));
  for (const [x, z] of [[2.35, 1.35], [3.25, 1.35], [2.35, 1.85], [3.25, 1.85]]) b.add(box(0.05, 0.4, 0.05), mat('#7f5539'), M(x, 0.2, z));
  col.addBox(2.3, 1.3, 3.3, 1.9, 0, 0.45);
  b.add(rbox(1.4, 1.8, 0.35, 0.02), mat('#a47148'), M(5.6, 0.9, 2.6, -Math.PI / 2));
  for (let i = 0; i < 12; i++) b.add(box(0.05, 0.25, 0.2), mat(['#e63946', '#3a86ff', '#ffd166', '#06d6a0'][i % 4]), M(5.45, 0.5 + Math.floor(i / 6) * 0.6, 2.15 + (i % 6) * 0.15));
  col.addBox(5.4, 1.9, 6, 3.3);
  b.addObject(plant(-5.3, 3.6));
  col.addCircle(-5.3, 3.6, 0.3);
  // Cocineta de fondo (decorativa).
  b.add(rbox(2.4, 0.9, 0.6, 0.03), mat('#ffffff'), M(2.4, 0.45, -4.15));
  b.add(rbox(2.5, 0.05, 0.65, 0.02), mat('#3d405b'), M(2.4, 0.92, -4.15));
  col.addBox(1.15, -4.5, 3.65, -3.8, 0, 0.95);
  scene.add(b.build());
  windowPane(scene, -5.98, 1.6, -0.6, 1.8, 1.1, Math.PI / 2);
  scene.add(burntOutletAt(5.98, 0.4, -0.4));
  sign(scene, 'CASA VITA', '#ff6b6b', 2.4, 0, 2.55, -S.d / 2 + 0.02);
  lights(scene, S, '#ffe8cc', 1.2, [[-3, 2.6, -3], [2.5, 2.6, 1.5]], 4.5, '#fff4e0', '#7a5c45');
  col.addCircle(2.2, 0.6, 0.35); // Doña Tere
  return { id: 'casa', scene, collision: col, anchors: {}, spawn: SCENES.casa.spawn, ambience: 'home' };
}

function burntOutletAt(x: number, y: number, z: number): THREE.Group {
  const o = burntOutlet();
  o.position.set(x, y, z);
  o.rotation.y = -Math.PI / 2;
  return o;
}

// ─────────────────────────────── SÚPER ───────────────────────────────

export function buildSuper(): InteriorBuild {
  const { scene, col, S, b } = base('super', '#1b263b', new THREE.MeshStandardMaterial({ map: tileTex('#f1faee', '#dfe9e6'), roughness: 0.35 }), '#e9f5db', 4, { trim: '#2a9d8f', ceiling: '#ffffff' });
  // Colisiones de anaqueles interactivos.
  col.addBox(-7.3, -3.7, -6.3, -1.3, 0, 2); // refrigerador (rotado)
  col.addBox(-2.6, -3.0, -0.4, -2.0, 0, 1);
  col.addBox(2.4, -2.9, 4.6, -2.1, 0, 2);
  col.addBox(5.0, 2.4, 6.0, 4.4, 0, 1); // caja
  col.addCircle(6.6, 3.4, 0.35); // Lalo
  col.addBox(-2.1, 3.15, -1.5, 4.05); // carrito
  col.addCircle(-3.2, 4.6, 0.15);
  // Pasillos de ambientación al fondo.
  for (const [x, t] of [[-4, 'LIMPIEZA'], [0.5, 'PANADERÍA'], [5, 'BEBIDAS']] as [number, string][]) {
    const g = gondola(t);
    g.root.position.set(x, 0, -5.6);
    b.addObject(g.root);
    col.addBox(x - 1.15, -6.0, x + 1.15, -5.3, 0, 2);
  }
  // Pilas de cajas en oferta.
  for (let i = 0; i < 6; i++) b.add(rbox(0.5, 0.35, 0.4, 0.02), mat(['#e63946', '#ffd166'][i % 2]), M(8.0 + (i % 2) * 0.55, 0.175 + Math.floor(i / 2) * 0.36, 0.5));
  col.addBox(7.7, 0.25, 8.9, 0.75);
  scene.add(b.build());
  sign(scene, 'SÚPER DEL GOLFO', '#2a9d8f', 4, 0, 4.0, -S.d / 2 + 0.02, 0, 0.4);
  sign(scene, 'OFERTA', '#e63946', 1.6, 8.3, 2.0, 0.6, 0, 0.5);
  sign(scene, 'CAJA 1', '#264653', 1.2, 5.5, 2.4, 3.4, -Math.PI / 2, 0.4);
  for (let i = 0; i < 3; i++) {
    const l = mesh(rbox(3, 0.08, 0.3, 0.02), glowMat('#ffffff', 1.4), -5 + i * 5, S.h - 0.1, 0, false);
    scene.add(l);
  }
  lights(scene, S, '#ffffff', 1.3, [[-5, 4.3, 0], [0, 4.3, 0], [5, 4.3, 0]], 6, '#ffffff', '#8d99ae');
  return { id: 'super', scene, collision: col, anchors: {}, spawn: SCENES.super.spawn, ambience: 'store' };
}

// ─────────────────────────────── FÁBRICA ───────────────────────────────

export function buildFabrica(): InteriorBuild {
  const fl = concreteTex('#9ea7ad').clone();
  fl.needsUpdate = true;
  const { scene, col, S, b } = base('fabrica', '#22223b', new THREE.MeshStandardMaterial({ map: fl, roughness: 0.8 }), '#cad2c5', 5, { ceiling: '#8d99ae' });
  // Línea (instancia line_1 en z = -2.2).
  col.addBox(-6.3, -3.0, 6.3, -1.85, 0, 2.4);
  col.addBox(0.3, -1.6, 1.3, -0.85, 0, 0.2); // tarima de rechazo
  col.addBox(4.1, -1.65, 6.0, -1.25, 0, 0.4); // cajas
  col.addBox(-8.9, 4.2, -8.1, 4.8); // EPP
  col.addCircle(3.2, 1.6, 0.35); // Ing. Rubén
  // Pasillo peatonal pintado.
  const yel = mat('#ffd166', { rough: 0.6 });
  for (const z of [-0.6, 1.4]) b.add(box(20, 0.01, 0.1), yel, M(0, 0.006, z), false);
  // Racks de almacén al fondo.
  const rack = mat('#fb8500', { rough: 0.5, metal: 0.3 });
  for (let r = 0; r < 3; r++) {
    const x = -7 + r * 7;
    for (const dx of [-1.5, 1.5]) b.add(box(0.1, 3.2, 0.1), rack, M(x + dx, 1.6, -6.2));
    for (const y of [0.1, 1.2, 2.3]) {
      b.add(box(3.1, 0.08, 0.9), mat('#264653'), M(x, y, -6.2));
      for (let k = 0; k < 3; k++) b.add(rbox(0.8, 0.6, 0.7, 0.03), mat('#c9a26b', { rough: 0.8 }), M(x - 1 + k, y + 0.34, -6.2));
    }
    col.addBox(x - 1.6, -6.7, x + 1.6, -5.7);
  }
  // Montacargas estilizado.
  const fork = new THREE.Group();
  fork.add(mesh(rbox(1.0, 0.6, 1.6, 0.08), mat('#ffd166'), 0, 0.45, 0));
  fork.add(mesh(rbox(0.9, 0.8, 0.05, 0.02), mat('#2b2d42'), 0, 1.15, -0.2));
  for (const x of [-0.55, 0.55]) for (const z of [-0.5, 0.5]) fork.add(mesh(cyl(0.18, 0.18, 0.15, 12), mat('#1d1d22'), x, 0.18, z).rotateZ(Math.PI / 2));
  fork.add(mesh(box(0.06, 1.8, 0.06), mat('#2b2d42'), -0.3, 0.9, -0.85));
  fork.add(mesh(box(0.06, 1.8, 0.06), mat('#2b2d42'), 0.3, 0.9, -0.85));
  fork.add(mesh(box(0.1, 0.04, 0.9), mat('#adb5bd'), -0.25, 0.1, -1.3));
  fork.add(mesh(box(0.1, 0.04, 0.9), mat('#adb5bd'), 0.25, 0.1, -1.3));
  fork.position.set(8.5, 0, 2.5);
  fork.rotation.y = -0.6;
  b.addObject(fork);
  col.addCircle(8.3, 2.3, 1.1);
  scene.add(b.build());
  sign(scene, 'FÁBRICA VITA · AGUA PURIFICADA', '#fb8500', 5, 0, 5.4, -S.d / 2 + 0.02, 0, 0.3);
  sign(scene, 'LA CALIDAD SE CONSTRUYE EN EL PROCESO', '#1d3557', 4, -S.w / 2 + 0.02, 3.2, 1.5, Math.PI / 2, 0.2);
  for (let i = 0; i < 4; i++) windowPane(scene, -7.5 + i * 5, 5.6, -S.d / 2 + 0.03, 2.4, 0.9, 0, '#495057');
  for (let i = 0; i < 4; i++) {
    const l = new THREE.Group();
    l.add(mesh(new THREE.ConeGeometry(0.5, 0.35, 16, 1, true), mat('#495057', { side: THREE.DoubleSide }), 0, 0, 0, false));
    l.add(mesh(sphere(0.14, 10, 8), glowMat('#fff3c4', 1.6), 0, -0.1, 0, false));
    l.position.set(-6 + i * 4, S.h - 1.0, 0);
    scene.add(l);
  }
  lights(scene, S, '#f1f5ff', 1.35, [[-6, 5.5, 0], [-2, 5.5, 0], [2, 5.5, 0], [6, 5.5, 0]], 7, '#f1f5ff', '#5c677d');
  return { id: 'fabrica', scene, collision: col, anchors: {}, spawn: SCENES.fabrica.spawn, ambience: 'factory' };
}

// ─────────────────────────────── PRIMEROS AUXILIOS ───────────────────────────────

export function buildAuxilios(): InteriorBuild {
  const { scene, col, S, b } = base('auxilios', '#1d3557', new THREE.MeshStandardMaterial({ map: tileTex('#f8f9fa', '#e9ecef'), roughness: 0.4 }), '#f1faee', 2.2, { trim: '#2a9d8f', ceiling: '#ffffff' });
  col.addBox(-0.45, -2.1, 0.45, -0.3, 0, 0.25); // maniquí (solo bloquea caminar encima)
  col.addCircle(3.2, 1.4, 0.35); // Ana
  // Sillas del aula.
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 4; c++) {
      const x = -4.5 + c * 1.1;
      const z = 1.2 + r * 1.3;
      b.add(rbox(0.45, 0.05, 0.45, 0.02), mat('#2a9d8f'), M(x, 0.45, z));
      b.add(rbox(0.45, 0.4, 0.05, 0.02), mat('#2a9d8f'), M(x, 0.7, z + 0.22));
      for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) b.add(box(0.03, 0.45, 0.03), mat('#adb5bd'), M(x + dx, 0.225, z + dz));
      col.addCircle(x, z, 0.3);
    }
  // Camilla.
  b.add(rbox(0.7, 0.1, 1.9, 0.04), mat('#ffffff'), M(4.6, 0.8, -2.5));
  b.add(rbox(0.72, 0.06, 1.95, 0.02), mat('#adb5bd', { metal: 0.6 }), M(4.6, 0.72, -2.5));
  for (const [dx, dz] of [[-0.3, -0.85], [0.3, -0.85], [-0.3, 0.85], [0.3, 0.85]]) b.add(box(0.04, 0.72, 0.04), mat('#adb5bd', { metal: 0.6 }), M(4.6 + dx, 0.36, -2.5 + dz));
  col.addBox(4.2, -3.5, 5.0, -1.5);
  // Botiquín de pared.
  b.add(rbox(0.6, 0.5, 0.18, 0.03), mat('#ffffff'), M(5.9, 1.5, 0.5, -Math.PI / 2));
  b.add(box(0.06, 0.3, 0.1), mat('#e63946'), M(5.8, 1.5, 0.5));
  b.add(box(0.06, 0.1, 0.3), mat('#e63946'), M(5.8, 1.5, 0.5));
  scene.add(b.build());
  sign(scene, 'CENTRO DE PRIMEROS AUXILIOS', '#2a9d8f', 3.6, 0, 2.85, -S.d / 2 + 0.02, 0, 0.3);
  sign(scene, 'EMERGENCIAS: 911', '#e63946', 1.8, -S.w / 2 + 0.02, 2.2, 1.6, Math.PI / 2, 0.4);
  const board = textBoard('rcp_aula', 'RCP ADULTO', ['1. ¿Escena segura?', '2. ¿Responde?', '3. Llama al 911 y pide un DEA', '4. ¿Respira normal? (10 s)', '5. 30 compresiones: 100–120/min, 5–6 cm', '6. Usa el DEA en cuanto llegue'], '#ff5b8a', 2.0, 1.3);
  board.position.set(-3.0, 1.6, -S.d / 2 + 0.03);
  scene.add(board);
  lights(scene, S, '#ffffff', 1.2, [[-2.5, 3, -1], [2.5, 3, -1], [0, 3, 2.5]], 4.5, '#ffffff', '#8d99ae');
  return { id: 'auxilios', scene, collision: col, anchors: {}, spawn: SCENES.auxilios.spawn, ambience: 'clinic' };
}

// ─────────────────────────────── ELECTRÓNICA ───────────────────────────────

export function buildElectronica(): InteriorBuild {
  const { scene, col, S, b } = base('electronica', '#0b132b', new THREE.MeshStandardMaterial({ map: tileTex('#dee2e6', '#ced4da'), roughness: 0.5 }), '#e0fbfc', 2.2, { trim: '#3a86ff', ceiling: '#f8f9fa' });
  const bench = labBench();
  bench.position.set(0, 0, -3.57);
  b.addObject(bench);
  col.addBox(-1.75, -4.5, 1.75, -3.1, 0, 0.95);
  // Mesa lateral con osciloscopio y fuente.
  b.add(rbox(0.9, 0.06, 2.4, 0.02), mat('#e9ecef'), M(5.4, 0.89, -1.5));
  for (const z of [-2.6, -0.4]) b.add(rbox(0.8, 0.86, 0.06, 0.02), mat('#2b2d42'), M(5.4, 0.43, z));
  b.add(rbox(0.5, 0.3, 0.4, 0.03), mat('#457b9d'), M(5.45, 1.07, -2.0));
  b.add(rbox(0.4, 0.22, 0.35, 0.03), mat('#2b2d42'), M(5.45, 1.03, -1.2));
  col.addBox(4.9, -2.75, 5.9, -0.25, 0, 0.95);
  // Organizador de componentes.
  b.add(rbox(1.6, 1.2, 0.35, 0.03), mat('#3a86ff'), M(-4.8, 1.4, -4.25));
  for (let i = 0; i < 24; i++) b.add(rbox(0.22, 0.12, 0.05, 0.01), mat(['#ffd166', '#ef476f', '#06d6a0', '#ffffff'][i % 4]), M(-5.45 + (i % 6) * 0.26, 0.95 + Math.floor(i / 6) * 0.25, -4.06));
  col.addBox(-5.6, -4.5, -4.0, -4.0);
  scene.add(b.build());
  // Pantalla del osciloscopio con onda (emisiva).
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), glowMat('#06d6a0', 0.8));
  scr.position.set(5.19, 1.1, -2.0);
  scr.rotation.y = -Math.PI / 2;
  scene.add(scr);
  sign(scene, 'TALLER DE ELECTRÓNICA', '#3a86ff', 3.2, 0, 2.65, -S.d / 2 + 0.02, 0, 0.3);
  sign(scene, 'BAJA TENSIÓN: 9 V', '#ffd166', 1.6, -S.w / 2 + 0.02, 2.4, 1.8, Math.PI / 2, 0.2);
  col.addCircle(2.6, 0.4, 0.35); // Neto
  lights(scene, S, '#f1f5ff', 1.2, [[0, 2.8, -3], [-3, 2.8, 1], [3, 2.8, 1]], 4.5, '#f1f5ff', '#5c677d');
  return { id: 'electronica', scene, collision: col, anchors: {}, spawn: SCENES.electronica.spawn, ambience: 'lab' };
}

// ─────────────────────────────── NEGOCIOS ───────────────────────────────

export function buildNegocios(): InteriorBuild {
  const { scene, col, S, b } = base('negocios', '#22223b', new THREE.MeshStandardMaterial({ map: woodTex('#8d6e63'), roughness: 0.6 }), '#e7ecef', 2.2, { trim: '#5e60ce', ceiling: '#f8f9fa' });
  col.addBox(-0.95, -3.05, 0.95, -2.15, 0, 0.8); // escritorio
  const ch = officeChair('#5e60ce');
  ch.position.set(1.9, 0, -0.6);
  ch.rotation.y = Math.PI * 0.25;
  b.addObject(ch);
  col.addCircle(1.9, -0.6, 0.4);
  const ch2 = officeChair('#264653');
  ch2.position.set(0, 0, -3.5);
  b.addObject(ch2);
  col.addCircle(-3.0, 1.0, 0.35); // Marisol
  // Librero, sofá de espera y garrafón.
  b.add(rbox(1.8, 2.0, 0.4, 0.02), mat('#5c4033'), M(-4.6, 1.0, -4.7));
  for (let i = 0; i < 15; i++) b.add(box(0.06, 0.3, 0.22), mat(['#5e60ce', '#ffd166', '#e76f51', '#2a9d8f', '#f1faee'][i % 5]), M(-5.3 + (i % 5) * 0.3, 0.55 + Math.floor(i / 5) * 0.6, -4.55));
  col.addBox(-5.5, -4.95, -3.7, -4.45);
  b.add(rbox(2.0, 0.45, 0.8, 0.12), mat('#ffb703', { rough: 0.8 }), M(4.3, 0.35, 3.6));
  b.add(rbox(2.0, 0.55, 0.2, 0.08), mat('#ffb703', { rough: 0.8 }), M(4.3, 0.75, 3.95));
  col.addBox(3.3, 3.2, 5.3, 4.1);
  b.add(cyl(0.16, 0.16, 0.9, 14), mat('#adb5bd'), M(5.6, 0.45, 1.0));
  b.add(cyl(0.15, 0.15, 0.4, 14), mat('#a2d2ff', { transparent: true, opacity: 0.7 }), M(5.6, 1.1, 1.0));
  col.addCircle(5.6, 1.0, 0.25);
  b.addObject(plant(-5.4, 4.2, 1.2));
  b.addObject(plant(5.4, -4.4));
  col.addCircle(-5.4, 4.2, 0.35);
  scene.add(b.build());
  for (let i = 0; i < 3; i++) windowPane(scene, S.w / 2 - 0.02, 1.8, -3 + i * 2, 1.5, 1.4, -Math.PI / 2, '#495057');
  sign(scene, 'CENTRO DE NEGOCIOS', '#5e60ce', 3, 0, 2.9, -S.d / 2 + 0.02, 0, 0.3);
  rodLamp(scene, 0, -2.6);
  lights(scene, S, '#fff4e6', 1.2, [[0, 3, -2.5], [-3, 3, 2], [3, 3, 2]], 4.5, '#fff4e6', '#6b5b4b');
  return { id: 'negocios', scene, collision: col, anchors: {}, spawn: SCENES.negocios.spawn, ambience: 'office' };
}

function rodLamp(scene: THREE.Scene, x: number, z: number): void {
  const g = new THREE.Group();
  g.add(rod(new THREE.Vector3(0, 3.4, 0), new THREE.Vector3(0, 2.6, 0), 0.01, mat('#222')));
  g.add(mesh(cyl(0.35, 0.35, 0.06, 20), mat('#2b2d42'), 0, 2.58, 0, false));
  g.add(mesh(cyl(0.3, 0.3, 0.02, 20), glowMat('#fff3c4', 1.5), 0, 2.55, 0, false));
  g.position.set(x, 0, z);
  scene.add(g);
}

export const EXTRA_INTERIORS: Record<string, () => InteriorBuild> = {
  casa: buildCasa,
  super: buildSuper,
  fabrica: buildFabrica,
  auxilios: buildAuxilios,
  electronica: buildElectronica,
  negocios: buildNegocios,
};
