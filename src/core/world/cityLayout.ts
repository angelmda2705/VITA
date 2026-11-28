/**
 * Trazado de la región inicial de VITA, inspirada en Tampico y Ciudad Madero (Tamaulipas).
 *
 * IMPORTANTE (requisito geográfico): este trazado NO reproduce calles reales. Es una
 * composición estilizada y compacta. Cada zona declara su categoría:
 *   1 = geografía real · 2 = basado en referencias reales · 3 = reconstrucción aproximada · 4 = ficticio para aprendizaje
 * Ninguna zona de esta versión es de categoría 1: no se usaron datos cartográficos.
 */

export type GeoCategory = 1 | 2 | 3 | 4;

export const GEO_LABEL: Record<GeoCategory, string> = {
  1: 'Geografía real',
  2: 'Basado en referencias reales',
  3: 'Reconstrucción aproximada',
  4: 'Escenario ficticio para el aprendizaje',
};

export interface Zone {
  id: string;
  name: string;
  category: GeoCategory;
  /** Rectángulo [minX, minZ, maxX, maxZ] en metros. */
  rect: [number, number, number, number];
  inspiredBy?: string;
  note: string;
  palette: string[];
}

export const ZONES: Zone[] = [
  {
    id: 'centro',
    name: 'Centro (estilo histórico)',
    category: 3,
    rect: [-128, -34, -58, 34],
    inspiredBy: 'Centro Histórico de Tampico (plazas, portales y balcones de hierro forjado)',
    note: 'Representación aproximada y estilizada. La plaza, el kiosco y los edificios son reinterpretaciones; no son réplicas ni respetan la traza real.',
    palette: ['#f2c6a0', '#e88f6a', '#f6e3b4', '#9ed2c6', '#d36e70'],
  },
  {
    id: 'oficios',
    name: 'Barrio de Oficios',
    category: 4,
    rect: [-58, -34, 48, 34],
    note: 'Barrio ficticio diseñado para el aprendizaje: taller, cocina escuela, súper, electrónica, negocios y primeros auxilios.',
    palette: ['#ff9f5a', '#ffd166', '#06d6a0', '#4cc9f0', '#f78fb3'],
  },
  {
    id: 'palmas',
    name: 'Colonia Las Palmas',
    category: 4,
    rect: [-58, -96, 48, -34],
    note: 'Vecindario residencial ficticio con casas coloridas típicas de una ciudad costera del Golfo.',
    palette: ['#ffadad', '#ffd6a5', '#caffbf', '#9bf6ff', '#bdb2ff'],
  },
  {
    id: 'laguna',
    name: 'Parque de la Laguna',
    category: 2,
    rect: [-128, -110, -58, -34],
    inspiredBy: 'Laguna del Carpintero (Tampico)',
    note: 'Parque con laguna inspirado en una referencia real; forma, tamaño y ubicación son inventados.',
    palette: ['#2a9d8f', '#8ac926'],
  },
  {
    id: 'industrial',
    name: 'Zona Industrial',
    category: 2,
    rect: [48, -60, 104, 46],
    inspiredBy: 'La tradición petrolera e industrial de Ciudad Madero',
    note: 'Instalaciones estilizadas y ficticias (fábrica, tanques, bodegas). No representan ninguna planta real.',
    palette: ['#8d99ae', '#ef8354', '#2b2d42'],
  },
  {
    id: 'playa',
    name: 'Playa y malecón',
    category: 2,
    rect: [104, -110, 140, 46],
    inspiredBy: 'Playa Miramar (Ciudad Madero) y sus escolleras',
    note: 'Playa estilizada inspirada en la costa del Golfo de México; no reproduce la línea de costa real.',
    palette: ['#f4d58d', '#2ec4b6', '#ff9f1c'],
  },
  {
    id: 'puerto',
    name: 'Puerto',
    category: 2,
    rect: [48, 46, 140, 96],
    inspiredBy: 'El puerto de Tampico y el río Pánuco',
    note: 'Muelle, grúas y contenedores estilizados inspirados en la actividad portuaria de la región; distribución inventada.',
    palette: ['#e63946', '#457b9d', '#f1c40f', '#2a9d8f'],
  },
  {
    id: 'sur',
    name: 'Ribera sur',
    category: 3,
    rect: [-128, 34, 48, 96],
    inspiredBy: 'La ribera del río Pánuco',
    note: 'Calles y bodegas junto al río, aproximadas.',
    palette: ['#cdb4db', '#ffc8dd', '#a2d2ff'],
  },
];

export interface Road {
  id: string;
  name: string;
  /** Segmento recto: [x1, z1, x2, z2]. */
  seg: [number, number, number, number];
  width: number;
  /** Las calles de VITA son ficticias. */
  fictional: true;
}

export const ROADS: Road[] = [
  { id: 'av_golfo', name: 'Av. del Golfo (ficticia)', seg: [-62, 0, 104, 0], width: 12, fictional: true },
  { id: 'calle_palmas', name: 'Calle Las Palmas (ficticia)', seg: [-62, -48, 48, -48], width: 8, fictional: true },
  { id: 'calle_ribera', name: 'Calle Ribera (ficticia)', seg: [-62, 44, 104, 44], width: 8, fictional: true },
  { id: 'calle_oficios', name: 'Calle de los Oficios (ficticia)', seg: [-62, -48, -62, 44], width: 8, fictional: true },
  { id: 'calle_centro', name: 'Calle del Mercado (ficticia)', seg: [-6, -48, -6, 44], width: 8, fictional: true },
  { id: 'calle_industria', name: 'Calle Industria (ficticia)', seg: [48, -48, 48, 44], width: 8, fictional: true },
  { id: 'malecon', name: 'Malecón (ficticio)', seg: [104, -60, 104, 44], width: 8, fictional: true },
];

export type BuildingStyle = 'colonial' | 'house' | 'shop' | 'workshop' | 'restaurant' | 'market' | 'tower' | 'clinic' | 'factory' | 'warehouse' | 'lab' | 'church';

export interface Building {
  id: string;
  name?: string;
  style: BuildingStyle;
  /** Centro y tamaño de la planta (m). */
  x: number;
  z: number;
  w: number;
  d: number;
  floors: number;
  color: string;
  accent: string;
  /** Lado de la fachada principal. */
  face: 'n' | 's' | 'e' | 'w';
  /** Interior accesible (id de escena). */
  interior?: string;
  sign?: string;
  /** Horario (hora local) para comercios. */
  hours?: [number, number];
}

/** Edificios con interior y fachada principal. */
export const LANDMARKS: Building[] = [
  { id: 'b_taller', name: 'Taller Mecánico VITA', style: 'workshop', x: -24, z: 19, w: 22, d: 18, floors: 2, color: '#f4a259', accent: '#264653', face: 'n', interior: 'taller', sign: 'TALLER VITA' },
  { id: 'b_cocina', name: 'Cocina Escuela La Jaiba', style: 'restaurant', x: -26, z: -18, w: 18, d: 15, floors: 2, color: '#ffd6a5', accent: '#e76f51', face: 's', interior: 'cocina', sign: 'COCINA ESCUELA LA JAIBA' },
  { id: 'b_super', name: 'Súper del Golfo', style: 'market', x: 18, z: -19, w: 26, d: 18, floors: 1, color: '#e9f5db', accent: '#2a9d8f', face: 's', interior: 'super', sign: 'SÚPER DEL GOLFO', hours: [7, 23] },
  { id: 'b_electronica', name: 'Taller de Electrónica', style: 'lab', x: 8, z: 17, w: 14, d: 13, floors: 2, color: '#bde0fe', accent: '#3a86ff', face: 'n', interior: 'electronica', sign: 'ELECTRÓNICA VITA' },
  { id: 'b_negocios', name: 'Centro de Negocios', style: 'tower', x: 30, z: 18, w: 15, d: 15, floors: 5, color: '#cfe8ef', accent: '#5e60ce', face: 'n', interior: 'negocios', sign: 'CENTRO DE NEGOCIOS', hours: [8, 20] },
  { id: 'b_auxilios', name: 'Centro de Primeros Auxilios', style: 'clinic', x: -46, z: 17, w: 14, d: 13, floors: 2, color: '#f8f9fa', accent: '#2a9d8f', face: 'n', interior: 'auxilios', sign: 'PRIMEROS AUXILIOS' },
  { id: 'b_casa', name: 'Casa Interactiva', style: 'house', x: -24, z: -60, w: 12, d: 11, floors: 1, color: '#ffadad', accent: '#2b2d42', face: 's', interior: 'casa', sign: 'CASA VITA' },
  { id: 'b_fabrica', name: 'Fábrica VITA', style: 'factory', x: 76, z: 20, w: 30, d: 24, floors: 2, color: '#8ecae6', accent: '#fb8500', face: 'n', interior: 'fabrica', sign: 'FÁBRICA VITA' },
];

/** Posición de la puerta (en la acera) de un edificio. */
export function doorOf(b: Building): { x: number; z: number; yaw: number } {
  const off = 0.6;
  switch (b.face) {
    case 'n':
      return { x: b.x, z: b.z - b.d / 2 - off, yaw: Math.PI };
    case 's':
      return { x: b.x, z: b.z + b.d / 2 + off, yaw: 0 };
    case 'e':
      return { x: b.x + b.w / 2 + off, z: b.z, yaw: Math.PI / 2 };
    case 'w':
      return { x: b.x - b.w / 2 - off, z: b.z, yaw: -Math.PI / 2 };
  }
}

/** Generador pseudoaleatorio determinista (mismo mundo en cada carga). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rectOf(b: { x: number; z: number; w: number; d: number }): [number, number, number, number] {
  return [b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2];
}

function overlap(a: [number, number, number, number], b: [number, number, number, number], pad = 0): boolean {
  return a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;
}

/** Rectángulo ocupado por una calle más sus banquetas. */
export function roadRect(r: Road, sidewalk = 3): [number, number, number, number] {
  const [x1, z1, x2, z2] = r.seg;
  const h = r.width / 2 + sidewalk;
  return [Math.min(x1, x2) - (x1 === x2 ? h : 0), Math.min(z1, z2) - (z1 === z2 ? h : 0), Math.max(x1, x2) + (x1 === x2 ? h : 0), Math.max(z1, z2) + (z1 === z2 ? h : 0)];
}

const PLAZA: [number, number, number, number] = [-116, -20, -70, 20];

/** Edificios de relleno, generados de forma determinista con identidad por zona. */
export function fillerBuildings(): Building[] {
  const out: Building[] = [];
  const r = rng(20240611);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const zoneById = (id: string) => ZONES.find((z) => z.id === id)!;
  const taken: [number, number, number, number][] = LANDMARKS.map((b) => rectOf(b));
  const roads = ROADS.map((rd) => roadRect(rd));
  const tryAdd = (b: Building) => {
    const rc = rectOf(b);
    if (roads.some((rr) => overlap(rc, rr))) return;
    if (taken.some((t) => overlap(rc, t, 1))) return;
    if (overlap(rc, PLAZA)) return;
    const lg = [LAGOON.x - LAGOON.rx - 6, LAGOON.z - LAGOON.rz - 6, LAGOON.x + LAGOON.rx + 6, LAGOON.z + LAGOON.rz + 6] as [number, number, number, number];
    if (overlap(rc, lg)) return;
    taken.push(rc);
    out.push(b);
  };

  // Centro: anillo de edificios coloniales alrededor de la plaza.
  const centro = zoneById('centro');
  for (let i = 0; i < 6; i++) {
    const x = -121 + i * 10.4;
    tryAdd({ id: `c_n${i}`, style: i === 2 ? 'church' : 'colonial', x, z: -27, w: 10, d: 11, floors: i === 2 ? 3 : 2 + (i % 2), color: pick(centro.palette), accent: '#3d405b', face: 's' });
    tryAdd({ id: `c_s${i}`, style: 'colonial', x, z: 27, w: 10, d: 11, floors: 2 + ((i + 1) % 2), color: pick(centro.palette), accent: '#3d405b', face: 'n' });
  }
  for (let i = 0; i < 4; i++) {
    tryAdd({ id: `c_w${i}`, style: 'colonial', x: -127, z: -15 + i * 10, w: 8, d: 9.6, floors: 2, color: pick(centro.palette), accent: '#3d405b', face: 'e' });
  }

  // Barrio de Oficios: comercios entre los edificios principales.
  const oficios = zoneById('oficios');
  const shopSlots: [number, number, 'n' | 's'][] = [
    [-50, -17, 's'],
    [36.5, -17, 's'],
    [6, 31, 'n'],
    [17, 31, 'n'],
    [32, 32, 'n'],
    [-46, 32, 'n'],
    [-24, 33, 'n'],
  ];
  const shopNames = ['Tortillería', 'Papelería', 'Farmacia', 'Refaccionaria', 'Panadería', 'Ferretería', 'Taquería', 'Nevería', 'Lavandería'];
  shopSlots.forEach(([x, z, face], i) => {
    tryAdd({ id: `o_${i}`, style: 'shop', x, z, w: 8.5, d: 9, floors: 1 + (i % 2), color: pick(oficios.palette), accent: '#1d3557', face, sign: shopNames[i % shopNames.length].toUpperCase() });
  });

  // Colonia Las Palmas: casas a ambos lados de la calle.
  const palmas = zoneById('palmas');
  for (let i = 0; i < 10; i++) {
    const x = -53 + i * 10;
    tryAdd({ id: `p_n${i}`, style: 'house', x, z: -61, w: 8.6, d: 10, floors: 1 + (r() > 0.6 ? 1 : 0), color: pick(palmas.palette), accent: '#2b2d42', face: 's' });
    tryAdd({ id: `p_s${i}`, style: 'house', x, z: -36, w: 8.6, d: 8, floors: 1 + (r() > 0.7 ? 1 : 0), color: pick(palmas.palette), accent: '#2b2d42', face: 'n' });
  }

  // Industrial: bodegas.
  for (let i = 0; i < 3; i++) tryAdd({ id: `i_w${i}`, style: 'warehouse', x: 62 + i * 15, z: -22, w: 13, d: 22, floors: 2, color: pick(['#adb5bd', '#ced4da', '#8d99ae']), accent: '#ef8354', face: 's' });

  // Ribera sur: bodegas y casas.
  const sur = zoneById('sur');
  for (let i = 0; i < 16; i++) {
    const x = -121 + i * 11;
    tryAdd({ id: `s_${i}`, style: i % 4 === 0 ? 'warehouse' : i % 3 === 0 ? 'shop' : 'house', x, z: 57, w: 9.5, d: 10, floors: 1 + (i % 2), color: pick(sur.palette), accent: '#3d405b', face: 'n' });
  }
  return out;
}

export interface POI {
  id: string;
  name: string;
  x: number;
  z: number;
  kind: 'learn' | 'shop' | 'landmark' | 'nature';
}

export const POIS: POI[] = [
  ...LANDMARKS.map((b) => ({ id: b.id, name: b.name!, x: doorOf(b).x, z: doorOf(b).z, kind: 'learn' as const })),
  { id: 'kiosco', name: 'Kiosco de la plaza', x: -93, z: 0, kind: 'landmark' },
  { id: 'playa', name: 'Playa', x: 118, z: -20, kind: 'nature' },
  { id: 'puerto', name: 'Puerto', x: 92, z: 70, kind: 'landmark' },
  { id: 'laguna', name: 'Laguna', x: -92, z: -72, kind: 'nature' },
];

/** Punto de aparición en la ciudad al salir de cada interior. */
export function citySpawn(from: string | null): { x: number; z: number; yaw: number } {
  const b = LANDMARKS.find((l) => l.interior === from);
  if (!b) return citySpawn('taller');
  const d = doorOf(b);
  const push = 2.2;
  return { x: d.x + Math.sin(d.yaw) * push, z: d.z + Math.cos(d.yaw) * push, yaw: d.yaw };
}

export const LAGOON = { x: -92, z: -72, rx: 24, rz: 17 };
export const COAST_X = 122;
export const RIVER_Z = 96;
export const WORLD_BOUNDS = { minX: -134, maxX: 140, minZ: -112, maxZ: 100 };
