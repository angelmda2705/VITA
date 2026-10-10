import * as THREE from 'three';
import { setVertexColorMaterial } from './geo';

/**
 * Materiales estilizados de VITA: PBR suave con un borde de luz (rim light) que
 * separa siluetas del fondo, como en los juegos de aventura 3D modernos.
 */
export const rimUniforms = {
  rimColor: { value: new THREE.Color('#fff4d6') },
  rimStrength: { value: 0.35 },
};

const cache = new Map<string, THREE.Material>();

export interface MatOpts {
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  map?: THREE.Texture;
  rim?: boolean;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flat?: boolean;
  vertexColors?: boolean;
}

function addRim(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = rimUniforms.rimColor;
    shader.uniforms.rimStrength = rimUniforms.rimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;\nuniform float rimStrength;')
      .replace(
        '#include <opaque_fragment>',
        `{
          vec3 vdir = normalize(vViewPosition);
          float rimF = pow(1.0 - clamp(dot(normal, vdir), 0.0, 1.0), 3.0);
          outgoingLight += rimColor * rimF * rimStrength * (0.35 + 0.65 * diffuseColor.rgb);
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'rim';
}

/** Material estándar cacheado por color y opciones. */
export function mat(color: string, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = color + JSON.stringify({ ...o, map: o.map?.uuid });
  let m = cache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (m) return m;
  m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: o.rough ?? 0.72,
    metalness: o.metal ?? 0,
    map: o.map ?? null,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
    flatShading: o.flat ?? false,
    vertexColors: o.vertexColors ?? false,
  });
  if (o.emissive) {
    m.emissive = new THREE.Color(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity ?? 1;
  }
  if (o.rim !== false) addRim(m);
  cache.set(key, m);
  return m;
}

/** Paleta base: colores saturados y coordinados. */
export const PAL = {
  skin: ['#f2c7a5', '#d9a07a', '#b97a56', '#8d5a3b', '#f5d0b9'],
  hair: ['#2b1d14', '#4a2f1d', '#111111', '#7a4b2a', '#c9a26b', '#9b9b9b'],
  cloth: ['#ff6b6b', '#4ecdc4', '#ffd166', '#5e60ce', '#06d6a0', '#ef476f', '#118ab2', '#f78c6b', '#83c5be', '#e9c46a'],
  metal: '#9aa5b1',
  darkMetal: '#3d4451',
  rubber: '#2a2d34',
  chrome: '#d8dee9',
  wood: '#b07d50',
  steel: '#c5ccd6',
};

/** Material para elementos que brillan de noche (ventanas, faroles). */
export const nightGlow = { value: 0 };

export function glowMat(color: string, base = 0): THREE.MeshStandardMaterial {
  const key = 'glow' + color + base;
  let m = cache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.6), emissive: new THREE.Color(color), emissiveIntensity: base, roughness: 0.4 });
  (m.userData as { glowBase: number }).glowBase = base;
  glowMats.push(m);
  cache.set(key, m);
  return m;
}

export const glowMats: THREE.MeshStandardMaterial[] = [];

/** Actualiza el brillo nocturno (0 = día, 1 = noche). */
export function setNight(n: number): void {
  nightGlow.value = n;
  for (const m of glowMats) m.emissiveIntensity = (m.userData as { glowBase: number }).glowBase + n * 1.6;
  rimUniforms.rimStrength.value = 0.35 * (1 - n * 0.6);
}

setVertexColorMaterial((r, m, side) => mat('#ffffff', { rough: r, metal: m, vertexColors: true, side }));
