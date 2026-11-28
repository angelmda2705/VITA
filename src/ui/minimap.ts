import { COAST_X, LAGOON, LANDMARKS, POIS, RIVER_Z, ROADS, WORLD_BOUNDS, ZONES, fillerBuildings } from '../core/world/cityLayout';

const fillers = fillerBuildings();
const GEO_COL: Record<number, string> = { 1: 'rgba(6,214,160,0.22)', 2: 'rgba(76,201,240,0.2)', 3: 'rgba(255,209,102,0.2)', 4: 'rgba(255,122,61,0.2)' };

/** Dibuja el mapa de la ciudad en un canvas (minimapa y mapa completo comparten código). */
export function drawCityMap(
  c: HTMLCanvasElement,
  player: { x: number; z: number; yaw: number } | null,
  full: boolean,
  view?: { cx: number; cz: number; scale: number; rot: number },
): void {
  const g = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  g.save();
  g.fillStyle = '#1e6fa8';
  g.fillRect(0, 0, W, H);
  const pad = 20;
  const sx = (W - pad * 2) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX);
  const sz = (H - pad * 2) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ);
  const fullScale = Math.min(sx, sz);
  if (view) {
    g.translate(W / 2, H / 2);
    g.rotate(view.rot);
    g.scale(view.scale, view.scale);
    g.translate(-view.cx, -view.cz);
  } else {
    g.translate(pad, pad);
    g.scale(fullScale, fullScale);
    g.translate(-WORLD_BOUNDS.minX, -WORLD_BOUNDS.minZ);
  }
  // Tierra.
  g.fillStyle = '#8fbf6a';
  g.fillRect(WORLD_BOUNDS.minX - 50, WORLD_BOUNDS.minZ - 50, 106 - (WORLD_BOUNDS.minX - 50), RIVER_Z - (WORLD_BOUNDS.minZ - 50));
  g.fillStyle = '#f2d8a2';
  g.fillRect(106, WORLD_BOUNDS.minZ - 50, COAST_X - 106, RIVER_Z - WORLD_BOUNDS.minZ + 50);
  if (full) for (const z of ZONES) {
    g.fillStyle = GEO_COL[z.category];
    g.fillRect(z.rect[0], z.rect[1], z.rect[2] - z.rect[0], z.rect[3] - z.rect[1]);
  }
  // Laguna.
  g.fillStyle = '#2a9dd8';
  g.beginPath();
  g.ellipse(LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz, 0, 0, Math.PI * 2);
  g.fill();
  // Muelle.
  g.fillStyle = '#ced4da';
  g.fillRect(53, 63, 78, 34);
  // Calles.
  g.strokeStyle = '#4a4f5c';
  g.lineCap = 'square';
  for (const r of ROADS) {
    g.lineWidth = r.width;
    g.beginPath();
    g.moveTo(r.seg[0], r.seg[1]);
    g.lineTo(r.seg[2], r.seg[3]);
    g.stroke();
  }
  // Plaza.
  g.fillStyle = '#e8d6b9';
  g.fillRect(-116, -20, 46, 40);
  // Edificios.
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (const b of fillers) g.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
  for (const b of LANDMARKS) {
    g.fillStyle = b.color;
    g.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
    g.strokeStyle = '#ff7a3d';
    g.lineWidth = 1.2;
    g.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
  }
  // Puntos de interés.
  const k = view ? 1 / view.scale : 1 / fullScale;
  for (const p of POIS) {
    g.fillStyle = p.kind === 'learn' ? '#ff7a3d' : p.kind === 'nature' ? '#06d6a0' : '#ffd166';
    g.beginPath();
    g.arc(p.x, p.z, 4.5 * k * (full ? 1.4 : 1.6), 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 1.5 * k;
    g.stroke();
    if (full) {
      g.save();
      g.translate(p.x, p.z);
      g.scale(k, k);
      g.fillStyle = '#fff';
      g.font = 'bold 13px system-ui';
      g.textAlign = 'center';
      g.shadowColor = '#000';
      g.shadowBlur = 4;
      g.fillText(p.name, 0, -12);
      g.restore();
    }
  }
  // Jugador.
  if (player) {
    g.save();
    g.translate(player.x, player.z);
    g.rotate(-player.yaw);
    g.scale(k * (full ? 1.8 : 1.4), k * (full ? 1.8 : 1.4));
    g.fillStyle = '#ffd166';
    g.strokeStyle = '#1b1d2e';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 9);
    g.lineTo(6, -6);
    g.lineTo(0, -3);
    g.lineTo(-6, -6);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  g.restore();
}

/** Minimapa circular que gira con la cámara. */
export class Minimap {
  private c: HTMLCanvasElement;
  private scene = 'ciudad';
  private t = 0;
  private label: HTMLElement;
  constructor(host: HTMLElement) {
    this.c = document.createElement('canvas');
    this.c.width = 220;
    this.c.height = 220;
    host.appendChild(this.c);
    this.label = document.createElement('div');
    Object.assign(this.label.style, { position: 'absolute', inset: '0', display: 'none', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontWeight: '800', padding: '18px', fontSize: '0.85em' });
    host.appendChild(this.label);
  }
  setScene(s: string): void {
    this.scene = s;
    const inside = s !== 'ciudad';
    this.label.style.display = inside ? 'flex' : 'none';
    this.c.style.opacity = inside ? '0.25' : '1';
    this.label.textContent = inside ? 'Interior · sal por la puerta verde' : '';
  }
  draw(x: number, z: number, yaw: number, camYaw: number): void {
    if (this.scene !== 'ciudad') return;
    // Refrescar a ~15 fps para ahorrar.
    const now = performance.now();
    if (now - this.t < 66) return;
    this.t = now;
    drawCityMap(this.c, { x, z, yaw }, false, { cx: x, cz: z, scale: 2.2, rot: camYaw });
  }
}
