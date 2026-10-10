import * as THREE from 'three';

/**
 * Texturas procedurales generadas en canvas: no requieren descargar recursos externos
 * y mantienen una dirección artística coherente (colores planos con detalles pintados).
 */
const cache = new Map<string, THREE.Texture>();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTex(c: HTMLCanvasElement, repeat = true, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function memo(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, seed = 1) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

export function asphaltTex(): THREE.Texture {
  return memo('asphalt', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#4a4f5c';
    g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 22, 7);
    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    return toTex(c);
  });
}

/** Asfalto con línea central discontinua (la textura se repite a lo largo). */
export function roadTex(): THREE.Texture {
  return memo('road', () => {
    const [c, g] = canvas(256, 512);
    g.fillStyle = '#474c59';
    g.fillRect(0, 0, 256, 512);
    noise(g, 256, 512, 18, 3);
    g.fillStyle = '#f4d35e';
    g.fillRect(124, 0, 8, 220);
    g.fillStyle = '#e9ecef';
    g.fillRect(10, 0, 5, 512);
    g.fillRect(241, 0, 5, 512);
    return toTex(c);
  });
}

export function sidewalkTex(): THREE.Texture {
  return memo('sidewalk', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#d9d2c5';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#b9b0a2';
    g.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 256);
      g.moveTo(0, i);
      g.lineTo(256, i);
      g.stroke();
    }
    noise(g, 256, 256, 10, 5);
    return toTex(c);
  });
}

export function plazaTex(): THREE.Texture {
  return memo('plaza', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#e8d6b9';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 2 ? '#e2c9a3' : '#efdfc3';
        g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
      }
    noise(g, 256, 256, 8, 9);
    return toTex(c);
  });
}

export function grassTex(): THREE.Texture {
  return memo('grass', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#6cbf4d';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(80,160,60,0.5)' : 'rgba(140,210,90,0.45)';
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      g.fillRect(x, y, 2, 5);
    }
    return toTex(c);
  });
}

export function sandTex(): THREE.Texture {
  return memo('sand', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#f2d8a2';
    g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 18, 11);
    g.strokeStyle = 'rgba(210,180,130,0.4)';
    g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      const y = i * 22 + 6;
      g.moveTo(0, y);
      g.bezierCurveTo(80, y - 6, 160, y + 6, 256, y);
      g.stroke();
    }
    return toTex(c);
  });
}

export function concreteTex(tint = '#c9c9c9'): THREE.Texture {
  return memo('concrete' + tint, () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = tint;
    g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 14, 13);
    g.strokeStyle = 'rgba(0,0,0,0.08)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, 256, 256);
    return toTex(c);
  });
}

export function tileTex(a = '#f1faee', b = '#dfe9e6'): THREE.Texture {
  return memo('tile' + a + b, () => {
    const [c, g] = canvas(256, 256);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? a : b;
        g.fillRect(x * 64, y * 64, 64, 64);
      }
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 256);
      g.moveTo(0, i);
      g.lineTo(256, i);
      g.stroke();
    }
    return toTex(c);
  });
}

export function woodTex(base = '#b5835a'): THREE.Texture {
  return memo('wood' + base, () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(80,45,20,${0.05 + Math.random() * 0.12})`;
      g.lineWidth = 1 + Math.random() * 2;
      g.beginPath();
      const y = Math.random() * 256;
      g.moveTo(0, y);
      g.bezierCurveTo(90, y + Math.random() * 10 - 5, 170, y + Math.random() * 10 - 5, 256, y);
      g.stroke();
    }
    return toTex(c);
  });
}

/** Ventanas de fachada: celda repetible con marco, vidrio y cortina. Canal alfa = vidrio (para brillo nocturno). */
export function windowTex(style: 'colonial' | 'modern' | 'house' | 'shop'): THREE.Texture {
  return memo('win' + style, () => {
    const [c, g] = canvas(128, 128);
    g.clearRect(0, 0, 128, 128);
    if (style === 'modern') {
      g.fillStyle = '#9fd3ff';
      g.fillRect(6, 6, 116, 116);
      const grad = g.createLinearGradient(0, 0, 128, 128);
      grad.addColorStop(0, 'rgba(255,255,255,0.55)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      g.fillStyle = grad;
      g.fillRect(6, 6, 116, 116);
      g.fillStyle = '#4a5a6a';
      g.fillRect(62, 6, 4, 116);
    } else {
      g.fillStyle = '#ffffff';
      g.fillRect(30, 18, 68, 96);
      g.fillStyle = '#5b8fb9';
      g.fillRect(36, 24, 56, 84);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(38, 26, 20, 80);
      g.fillStyle = '#ffffff';
      g.fillRect(62, 24, 4, 84);
      g.fillRect(36, 62, 56, 4);
      if (style === 'colonial') {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(64, 22, 34, Math.PI, 0);
        g.fill();
        g.fillStyle = '#5b8fb9';
        g.beginPath();
        g.arc(64, 24, 28, Math.PI, 0);
        g.fill();
      }
      if (style === 'house') {
        g.fillStyle = '#ffe8b6';
        g.fillRect(36, 24, 56, 18);
      }
    }
    return toTex(c);
  });
}

/** Letrero con texto (tipografía gruesa, estilo juego). */
export function signTex(text: string, bg = '#264653', fg = '#ffffff', w = 1024, h = 192): THREE.Texture {
  return memo(`sign:${text}:${bg}:${fg}:${w}x${h}`, () => {
    const [c, g] = canvas(w, h);
    const r = h * 0.28;
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, r);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.roundRect(14, 14, w - 28, h - 28, r * 0.8);
    g.stroke();
    let size = h * 0.5;
    g.font = `900 ${size}px "Baloo 2", "Trebuchet MS", system-ui, sans-serif`;
    while (g.measureText(text).width > w * 0.86 && size > 20) {
      size -= 4;
      g.font = `900 ${size}px "Baloo 2", "Trebuchet MS", system-ui, sans-serif`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillText(text, w / 2 + 4, h / 2 + 6);
    g.fillStyle = fg;
    g.fillText(text, w / 2, h / 2 + 2);
    return toTex(c, false);
  });
}

/** Papel picado: banderitas de colores recortadas. */
export function papelPicadoTex(): THREE.Texture {
  return memo('papel', () => {
    const [c, g] = canvas(512, 128);
    const cols = ['#ff006e', '#ffbe0b', '#3a86ff', '#8338ec', '#06d6a0', '#fb5607'];
    for (let i = 0; i < 8; i++) {
      const x = i * 64;
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.moveTo(x + 4, 6);
      g.lineTo(x + 60, 6);
      g.lineTo(x + 60, 100);
      for (let k = 0; k < 6; k++) g.lineTo(x + 60 - k * 9.3 - 4.6, k % 2 ? 100 : 118);
      g.lineTo(x + 4, 100);
      g.closePath();
      g.fill();
      g.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.arc(x + 14 + (k % 3) * 18, 30 + Math.floor(k / 3) * 30, 6, 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
    return toTex(c, true);
  });
}

/** Etiqueta flotante (para carteles y nombres). */
export function labelTex(text: string, sub = ''): THREE.Texture {
  return memo('label:' + text + sub, () => {
    const [c, g] = canvas(512, sub ? 160 : 110);
    g.fillStyle = 'rgba(20,24,40,0.82)';
    g.beginPath();
    g.roundRect(4, 4, 504, c.height - 8, 36);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = '800 46px "Baloo 2", system-ui, sans-serif';
    g.fillText(text, 256, 66);
    if (sub) {
      g.font = '600 30px system-ui, sans-serif';
      g.fillStyle = '#ffd166';
      g.fillText(sub, 256, 122);
    }
    return toTex(c, false);
  });
}

export function gradientTex(stops: [number, string][], vertical = true, size = 256): THREE.Texture {
  return memo('grad' + JSON.stringify(stops) + vertical, () => {
    const [c, g] = canvas(vertical ? 4 : size, vertical ? size : 4);
    const grad = vertical ? g.createLinearGradient(0, size, 0, 0) : g.createLinearGradient(0, 0, size, 0);
    for (const [o, col] of stops) grad.addColorStop(o, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    return toTex(c, false);
  });
}

/** Mancha radial suave (charcos de luz de faroles, sombras de contacto). */
export function blobTex(color = '255,220,150'): THREE.Texture {
  return memo('blob' + color, () => {
    const [c, g] = canvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, `rgba(${color},1)`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return toTex(c, false);
  });
}

/** Ojos estilizados para los personajes. */
export function eyeTex(iris = '#3b2a1a'): THREE.Texture {
  return memo('eye' + iris, () => {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = iris;
    g.beginPath();
    g.arc(32, 34, 17, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111';
    g.beginPath();
    g.arc(32, 34, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(25, 27, 5, 0, Math.PI * 2);
    g.fill();
    return toTex(c, false);
  });
}

/** Textura pintada a mano con una función de dibujo (memorizada por clave). */
export function paintTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false): THREE.Texture {
  return memo('paint:' + key, () => {
    const [c, g] = canvas(w, h);
    draw(g, w, h);
    return toTex(c, repeat);
  });
}
