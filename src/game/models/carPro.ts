/**
 * Auto de práctica realista (hatchback compacto) para el taller profesional.
 * Carrocería por perfil lateral extruido con biseles, pintura con barniz (clearcoat),
 * cristales, faros con lente y una rueda detallada: llanta con dibujo y costado,
 * rin de aleación de 5 rayos dobles, disco ventilado, caliper y birlos del cubo.
 * Medidas reales aproximadas: 4.1 m de largo, 1.74 m de ancho, 1.45 m de alto,
 * distancia entre ejes 2.5 m, ancho de vía 1.52 m, rueda 195/65 R15 (r ≈ 0.31 m).
 * Mira hacia -Z, igual que el modelo anterior (compatible con CarParts).
 */
import * as THREE from 'three';
import { cyl, mesh, rbox } from '../art/geo';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTex } from '../art/textures';
import { bakeTree } from '../art/bake';
import type { CarParts } from './vehicles';

const W = 1.68; // ancho de la carrocería sin biseles
const WHEEL_R = 0.31;
const AXLE: Record<'fl' | 'fr' | 'rl' | 'rr', [number, number]> = { fl: [-0.76, -1.25], fr: [0.76, -1.25], rl: [-0.76, 1.25], rr: [0.76, 1.25] };

let shared: ReturnType<typeof makeMaterials> | null = null;
function makeMaterials(color: string) {
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0d1b2a', metalness: 0.1, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.85, envMapIntensity: 1.4, side: THREE.DoubleSide });
  const blackTrim = new THREE.MeshStandardMaterial({ color: '#16181d', roughness: 0.55, metalness: 0.1 });
  const plastic = new THREE.MeshStandardMaterial({ color: '#23262d', roughness: 0.85, metalness: 0 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.08, metalness: 1 });
  const alloy = new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.22, metalness: 0.95 });
  const alloyDark = new THREE.MeshStandardMaterial({ color: '#5f6670', roughness: 0.35, metalness: 0.9 });
  const disc = new THREE.MeshStandardMaterial({ color: '#8b8f96', roughness: 0.45, metalness: 0.9 });
  const caliper = new THREE.MeshStandardMaterial({ color: '#c1121f', roughness: 0.35, metalness: 0.3 });
  const tread = paintTex('tire_tread', 512, 64, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a1a1a';
    // Ranuras longitudinales y bloques en "V".
    for (const y of [h * 0.3, h * 0.7]) g.fillRect(0, y - 2, w, 4);
    for (let x = 0; x < w; x += 16) {
      g.fillRect(x, 0, 4, h * 0.28);
      g.fillRect(x + 8, h * 0.72, 4, h * 0.28);
      g.beginPath();
      g.moveTo(x, h * 0.32);
      g.lineTo(x + 10, h * 0.5);
      g.lineTo(x, h * 0.68);
      g.lineTo(x + 3, h * 0.68);
      g.lineTo(x + 13, h * 0.5);
      g.lineTo(x + 3, h * 0.32);
      g.fill();
    }
  }, true);
  tread.colorSpace = THREE.NoColorSpace;
  const rubber = new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.92, metalness: 0, bumpMap: tread, bumpScale: 2.5 });
  const sidewallTex = paintTex('tire_sidewall_v2', 2048, 64, (g, w, h) => {
    g.fillStyle = '#1b1c1f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#34363c';
    g.font = '700 20px system-ui, sans-serif';
    g.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) g.fillText('VITA TOURING   195/65 R15 91H   MAX. PRESS. 44 PSI', 30 + (i * w) / 3, h * 0.55);
  }, true);
  const sidewall = new THREE.MeshStandardMaterial({ color: '#ffffff', map: sidewallTex, roughness: 0.9 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0.6, thickness: 0.02, transparent: true, opacity: 0.6 });
  const headLamp = new THREE.MeshStandardMaterial({ color: '#f8f9fa', emissive: new THREE.Color('#fff6e0'), emissiveIntensity: 0.15, roughness: 0.2, metalness: 0.6 });
  const tailLamp = new THREE.MeshStandardMaterial({ color: '#8d0f14', emissive: new THREE.Color('#ff2a2a'), emissiveIntensity: 0.25, roughness: 0.25 });
  return { paint, glass, blackTrim, plastic, chrome, alloy, alloyDark, disc, caliper, rubber, sidewall, lens, headLamp, tailLamp };
}

/** Curva y(z) suave que pasa por los puntos dados (interpolación Catmull-Rom). */
function profileFn(pts: [number, number][]): (z: number) => number {
  const curve = new THREE.SplineCurve(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const samples = curve.getPoints(400);
  return (z: number) => {
    if (z <= samples[0].x) return samples[0].y;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1];
      const b = samples[i];
      if (z <= b.x) return a.y + ((b.y - a.y) * (z - a.x)) / Math.max(1e-6, b.x - a.x);
    }
    return samples[samples.length - 1].y;
  };
}

interface Section {
  top: number;
  bottom: number;
  half: number;
  /** Exponente de la superelipse: 2 = elipse, 5–6 = caja redondeada. */
  n: number;
  /** Cuánto se cierran los costados hacia arriba. */
  tumble: number;
  yRef?: number;
  arc?: [number, number];
  /** Escala de la altura (cierra las puntas). */
  hScale?: number;
}

/** Superficie por secciones a lo largo de Z: malla indexada con normales suaves. */
function loft(z0: number, z1: number, nz: number, nt: number, sec: (z: number) => Section): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const closed = true;
  for (let i = 0; i <= nz; i++) {
    const z = z0 + ((z1 - z0) * i) / nz;
    const S = sec(z);
    const yc = (S.top + S.bottom) / 2;
    const h = Math.max(0.001, ((S.top - S.bottom) / 2) * (S.hScale ?? 1));
    const [a0, a1] = S.arc ?? [0, Math.PI * 2];
    for (let j = 0; j <= nt; j++) {
      const t = a0 + ((a1 - a0) * j) / nt;
      const c = Math.cos(t);
      const sn = Math.sin(t);
      const ex = 2 / S.n;
      let x = Math.sign(c) * Math.pow(Math.abs(c), ex) * S.half;
      const y = yc + Math.sign(sn) * Math.pow(Math.abs(sn), ex) * h;
      const ref = S.yRef ?? 0.55;
      const k = THREE.MathUtils.clamp((y - ref) / 0.45, 0, 1);
      x *= 1 - S.tumble * k * k;
      pos.push(x, y, z);
    }
  }
  const row = nt + 1;
  for (let i = 0; i < nz; i++)
    for (let j = 0; j < nt; j++) {
      const a = i * row + j;
      const b = a + row;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  void closed;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // Soldar la costura de la sección para que las normales sean continuas.
  const m = mergeVertices(g, 1e-5);
  m.computeVertexNormals();
  return m;
}

/** Fusiona las piezas lisas (mismo acabado) para reducir llamadas de dibujo; conserva pintura, cristal y relieves. */
function optimize(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mt = m.material as THREE.MeshStandardMaterial;
    if ((mt as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial || mt.bumpMap || mt.map) m.userData.noBake = true;
  });
  bakeTree(root);
}

/** Rueda detallada: llanta con dibujo, costados con leyenda y rin de aleación. */
export function buildWheelPro(flat = false, color = '#ff7a3d'): THREE.Group {
  shared ??= makeMaterials(color);
  const M = shared;
  const g = new THREE.Group();
  const r = WHEEL_R;
  const wdt = 0.195;
  // Banda de rodamiento (cilindro abierto con relieve) y costados abombados.
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, wdt * 0.86, 64, 1, true), M.rubber);
  band.rotation.z = Math.PI / 2;
  band.castShadow = true;
  g.add(band);
  for (const s of [-1, 1]) {
    const ringGeo = new THREE.RingGeometry(r * 0.63, r * 0.995, 96, 1);
    // UV polares: la leyenda corre alrededor del costado en lugar de estirarse.
    const pos = ringGeo.attributes.position as THREE.BufferAttribute;
    const uv = ringGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const a = Math.atan2(y, x) / (Math.PI * 2) + 0.5;
      uv.setXY(i, s > 0 ? 1 - a : a, (Math.hypot(x, y) - r * 0.63) / (r * 0.365));
    }
    const side = new THREE.Mesh(ringGeo, M.sidewall);
    side.rotation.y = (s * Math.PI) / 2;
    side.position.x = (s * wdt) / 2;
    g.add(side);
    const shoulder = new THREE.Mesh(new THREE.TorusGeometry(r * 0.955, 0.022, 10, 64), M.rubber);
    shoulder.rotation.y = Math.PI / 2;
    shoulder.position.x = s * wdt * 0.44;
    g.add(shoulder);
  }
  // Rin: barril, pestaña pulida y 5 rayos dobles.
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.63, r * 0.63, wdt * 0.9, 48, 1, true), M.alloyDark);
  barrel.material.side = THREE.DoubleSide;
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.635, 0.012, 8, 48), M.alloy);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = wdt * 0.46;
  g.add(lip);
  const face = new THREE.Group();
  face.position.x = wdt * 0.36;
  g.add(face);
  const center = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 32), M.alloy);
  center.rotation.z = Math.PI / 2;
  face.add(center);
  const spokeShape = new THREE.Shape();
  spokeShape.moveTo(-0.018, 0.07);
  spokeShape.lineTo(-0.03, r * 0.6);
  spokeShape.lineTo(0.03, r * 0.6);
  spokeShape.lineTo(0.018, 0.07);
  const spokeGeo = new THREE.ExtrudeGeometry(spokeShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
  spokeGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = (Math.floor(i / 2) / 5) * Math.PI * 2 + (i % 2 ? 0.16 : -0.16);
    const sp = new THREE.Mesh(spokeGeo, M.alloy);
    sp.rotation.x = -a;
    sp.position.x = -0.02;
    sp.castShadow = true;
    face.add(sp);
  }
  // Tapón central con logotipo.
  const capTex = paintTex('wheel_cap_' + color, 128, 128, (c, w, h) => {
    c.fillStyle = '#1d1f24';
    c.beginPath();
    c.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = color;
    c.font = '900 54px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('V', w / 2, h / 2 + 3);
  });
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.3, metalness: 0.4 }));
  cap.rotation.y = Math.PI / 2;
  cap.position.x = 0.027;
  face.add(cap);
  // Orificios de birlos (anillos oscuros alrededor de donde van las tuercas).
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    const hole = new THREE.Mesh(new THREE.RingGeometry(0.009, 0.016, 12), M.blackTrim);
    hole.rotation.y = Math.PI / 2;
    hole.position.set(0.026, Math.sin(a) * 0.06, Math.cos(a) * 0.06);
    face.add(hole);
  }
  optimize(g);
  if (flat) {
    // Llanta ponchada: la parte baja se aplasta y el costado se abomba.
    g.scale.set(1, 0.97, 1);
    band.scale.set(1, 1.04, 1);
    g.position.y = -0.02;
  }
  return g;
}

/** Disco de freno, caliper y espárragos del cubo (no giran con la rueda). */
function hubAssembly(M: ReturnType<typeof makeMaterials>, side: number): THREE.Group {
  const g = new THREE.Group();
  const discM = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.024, 48), M.disc);
  discM.rotation.z = Math.PI / 2;
  discM.position.x = -0.035;
  g.add(discM);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.05, 32), M.alloyDark);
  hat.rotation.z = Math.PI / 2;
  hat.position.x = -0.005;
  g.add(hat);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    const stud = new THREE.Mesh(cyl(0.006, 0.006, 0.05, 8), M.chrome);
    stud.rotation.z = Math.PI / 2;
    stud.position.set(0.03, Math.sin(a) * 0.06, Math.cos(a) * 0.06);
    g.add(stud);
  }
  const cal = mesh(rbox(0.07, 0.13, 0.16, 0.025), M.caliper, -0.03, 0.15, side * 0.08);
  cal.rotation.x = side * -0.5;
  g.add(cal);
  return g;
}

export function buildCarPro(color = '#e85d04', opts: { training?: boolean } = {}): CarParts {
  shared = makeMaterials(color);
  const M = shared;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const AR = 0.37; // radio del arco de rueda
  const AY = WHEEL_R;

  // Carrocería por secciones transversales (como un modelado por "loft"): superficies continuas.
  const topCurve = profileFn([
    [-2.1, 0.58],
    [-2.02, 0.74],
    [-1.85, 0.81],
    [-1.3, 0.9],
    [-0.86, 0.955],
    [0.2, 0.965],
    [1.2, 0.955],
    [1.4, 0.93],
    [1.98, 0.93],
    [2.08, 0.8],
  ]);
  const archBottom = (z: number) => {
    let y = 0.27;
    if (z < -1.95) y = 0.27 + (-1.95 - z) * 1.2;
    if (z > 1.95) y = 0.27 + (z - 1.95) * 1.5;
    for (const zc of [-1.25, 1.25]) {
      const d = Math.abs(z - zc);
      if (d < AR + 0.03) y = Math.max(y, AY + Math.sqrt(Math.max(0, (AR + 0.03) ** 2 - d * d)));
    }
    return y;
  };
  const lowerGeo = loft(-2.12, 2.1, 160, 56, (z) => {
    const d = z < 0 ? z + 2.12 : 2.1 - z;
    const end = Math.min(1, Math.max(0, d / 0.2));
    const taper = Math.sqrt(1 - (1 - end) ** 2);
    return { top: topCurve(z), bottom: archBottom(z), half: (W / 2 + 0.06) * (0.55 + 0.45 * taper) * taper ** 0.15, n: 5, tumble: 0.08, hScale: 0.25 + 0.75 * taper };
  });
  const lower = new THREE.Mesh(lowerGeo, M.paint);
  lower.castShadow = lower.receiveShadow = true;
  body.add(lower);

  // Habitáculo: cristales oscuros con pilares negros y techo "flotante" del color de la carrocería.
  const cabinW = 1.5;
  const cabinTop = profileFn([
    [-0.9, 0.95],
    [-0.5, 1.18],
    [-0.14, 1.38],
    [0.4, 1.455],
    [1.0, 1.44],
    [1.24, 1.33],
  ]);
  const cabinGeo = loft(-0.9, 1.24, 80, 48, (z) => ({ top: cabinTop(z), bottom: 0.93, half: cabinW / 2, n: 6, tumble: 0.22, yRef: 0.93 }));
  const cabin = new THREE.Mesh(cabinGeo, M.glass);
  body.add(cabin);
  const roofGeo = loft(-0.16, 1.2, 60, 24, (z) => ({ top: cabinTop(z) + 0.012, bottom: 0.93, half: cabinW / 2 + 0.012, n: 6, tumble: 0.22, yRef: 0.93, arc: [0.12, Math.PI - 0.12] }));
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshPhysicalMaterial({ color: (M.paint as THREE.MeshPhysicalMaterial).color, metalness: 0.45, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }));
  roof.castShadow = true;
  body.add(roof);

  // Detalles: líneas de puertas, manijas, espejos, molduras, defensas, parrilla y placa.
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.062);
    for (const z of [-0.78, 0.32, 1.18]) body.add(mesh(rbox(0.004, 0.62, 0.006, 0.002), M.blackTrim, x, 0.66, z, false));
    for (const z of [-0.12, 0.92]) body.add(mesh(rbox(0.018, 0.03, 0.15, 0.012), M.chrome, x + s * 0.008, 0.86, z, false));
    const mirror = new THREE.Group();
    mirror.add(mesh(rbox(0.07, 0.11, 0.17, 0.04), M.paint, 0, 0, 0));
    mirror.add(mesh(rbox(0.02, 0.06, 0.05, 0.01), M.blackTrim, -s * 0.05, -0.04, 0.05, false));
    mirror.position.set(s * (cabinW / 2 + 0.1), 1.02, -0.66);
    body.add(mirror);
    body.add(mesh(rbox(0.03, 0.06, 1.7, 0.02), M.plastic, s * (W / 2 + 0.035), 0.31, 0, false)); // estribo
  }
  body.add(mesh(rbox(0.8, 0.11, 0.06, 0.03), M.blackTrim, 0, 0.6, -2.07, false)); // parrilla
  const plateTex = paintTex('placa_vita', 256, 96, (c, w, h) => {
    c.fillStyle = '#f8f9fa';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a9d8f';
    c.fillRect(0, 0, w, 18);
    c.fillStyle = '#1d3557';
    c.font = '900 50px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('VTA-001', w / 2, 76);
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.14), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 }));
  plate.position.set(0, 0.55, 2.085);
  body.add(plate);

  // Faros y calaveras.
  const headlights: THREE.Mesh[] = [];
  const hazards: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const hl = mesh(rbox(0.3, 0.08, 0.1, 0.035), M.headLamp.clone(), s * 0.55, 0.71, -1.99, false);
    body.add(hl);
    headlights.push(hl);
    
    body.add(mesh(rbox(0.28, 0.09, 0.08, 0.03), M.tailLamp, s * 0.56, 0.78, 2.05, false));
    const amberM = new THREE.MeshStandardMaterial({ color: '#c77d00', emissive: new THREE.Color('#ffb703'), emissiveIntensity: 0, roughness: 0.3 });
    const hz = mesh(rbox(0.08, 0.05, 0.08, 0.02), amberM, s * 0.75, 0.7, -1.95, false);
    body.add(hz);
    hazards.push(hz);
    const hz2 = mesh(rbox(0.07, 0.05, 0.08, 0.02), amberM, s * 0.76, 0.8, 1.98, false);
    body.add(hz2);
    hazards.push(hz2);
  }
  if (opts.training) {
    // Franja didáctica del vehículo de práctica.
    for (const s of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.05), new THREE.MeshStandardMaterial({ color: '#f1faee', roughness: 0.4 }));
      stripe.rotation.y = (s * Math.PI) / 2;
      stripe.position.set(s * (W / 2 + 0.064), 0.6, 0);
      body.add(stripe);
    }
  }

  // Cajuela: piso alfombrado visible al abrir y portón con medallón.
  body.add(mesh(rbox(1.5, 0.02, 0.74, 0.01), new THREE.MeshStandardMaterial({ color: '#2b2d33', roughness: 1 }), 0, 0.945, 1.6, false));
  const trunkLid = new THREE.Group();
  trunkLid.position.set(0, 1.42, 1.18);
  body.add(trunkLid);
  // Portón: volumen que continúa la línea del techo hasta la defensa (coordenadas relativas a la bisagra).
  const HZ = 1.18;
  const HY = 1.42;
  const hatchTop = profileFn([
    [1.18, 1.43],
    [1.3, 1.4],
    [1.6, 1.26],
    [1.85, 1.08],
    [2.0, 0.97],
  ]);
  const hatchGeo = loft(1.2, 2.0, 50, 48, (z) => {
    const end = Math.min(1, Math.max(0, (2.0 - z) / 0.14));
    const taper = Math.sqrt(1 - (1 - end) ** 2);
    return { top: hatchTop(z), bottom: 0.925, half: (W / 2 + 0.01) * (0.55 + 0.45 * taper) * (z < 1.3 ? 0.93 : 1), n: 5, tumble: 0.22, yRef: 0.93, hScale: 0.3 + 0.7 * taper };
  });
  hatchGeo.translate(0, -HY, -HZ);
  const hatch = new THREE.Mesh(hatchGeo, M.paint);
  hatch.castShadow = true;
  trunkLid.add(hatch);
  const glassGeo = loft(1.28, 1.8, 30, 20, (z) => ({ top: hatchTop(z) + 0.012, bottom: 0.925, half: W / 2 + 0.02, n: 5, tumble: 0.22, yRef: 0.93, arc: [0.35, Math.PI - 0.35] }));
  glassGeo.translate(0, -HY, -HZ);
  const rearGlass = new THREE.Mesh(glassGeo, M.glass);
  trunkLid.add(rearGlass);

  // Pasos de rueda (forro plástico) y ruedas.
  const wheels = {} as CarParts['wheels'];
  const hubs = {} as CarParts['hubs'];
  for (const k of Object.keys(AXLE) as (keyof typeof AXLE)[]) {
    const [x, z] = AXLE[k];
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(AR - 0.005, AR - 0.005, W - 0.16, 24, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#0f1013', roughness: 1, side: THREE.BackSide }));
    liner.rotation.z = Math.PI / 2;
    liner.position.set(0, AY, z);
    body.add(liner);
    const hub = new THREE.Group();
    hub.position.set(x, WHEEL_R, z);
    if (x < 0) hub.rotation.y = Math.PI;
    root.add(hub);
    hubs[k] = hub;
    hub.add(hubAssembly(M, z < 0 ? -1 : 1));
    const w = buildWheelPro(false, color);
    hub.add(w);
    wheels[k] = w;
  }
  optimize(body);
  for (const h of Object.values(hubs)) optimize(h.children[0]);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { root, body, wheels, hubs, trunkLid, hazards, headlights };
}
