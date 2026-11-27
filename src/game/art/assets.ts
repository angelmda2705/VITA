/**
 * Recursos fotorrealistas CC0 (Poly Haven): modelos glTF, materiales PBR e iluminación HDRI.
 * Se cargan en segundo plano; mientras tanto la escena funciona y se ve con materiales base.
 * Créditos y licencia: public/assets/CREDITS.md.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const BASE = (import.meta.env?.BASE_URL ?? '/') + 'assets/';
let renderer: THREE.WebGLRenderer | null = null;
let pmrem: THREE.PMREMGenerator | null = null;
const gltfCache = new Map<string, Promise<THREE.Group>>();
const envCache = new Map<string, Promise<THREE.Texture>>();
const texLoader = new THREE.TextureLoader();
const pending = new Set<Promise<unknown>>();

/** Debe llamarse una vez con el renderizador (para preparar los mapas de entorno). */
export function initAssets(r: THREE.WebGLRenderer): void {
  renderer = r;
  pmrem = new THREE.PMREMGenerator(r);
}

function track<T>(p: Promise<T>): Promise<T> {
  pending.add(p);
  p.finally(() => pending.delete(p));
  return p;
}

/** Promesa que se resuelve cuando no queda ningún recurso cargando (útil para pruebas y capturas). */
export async function assetsIdle(): Promise<void> {
  while (pending.size) await Promise.allSettled([...pending]);
}

/** Modelo glTF de Poly Haven (en metros reales). Devuelve una copia lista para colocar. */
export function loadModel(id: string): Promise<THREE.Group> {
  let p = gltfCache.get(id);
  if (!p) {
    p = track(
      new GLTFLoader().loadAsync(`${BASE}models/${id}/${id}_1k.gltf`).then((g) => {
        g.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        return g.scene;
      }),
    );
    gltfCache.set(id, p);
  }
  return p.then((s) => s.clone(true));
}

/** Coloca un modelo dentro de un grupo cuando termina de cargar. */
export function placeModel(parent: THREE.Object3D, id: string, x: number, y: number, z: number, ry = 0, scale = 1, only?: string): THREE.Group {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.y = ry;
  holder.scale.setScalar(scale);
  parent.add(holder);
  loadModel(id)
    .then((m) => {
      if (only) {
        // Algunos paquetes traen varias variantes: conservar solo una.
        const keep = m.getObjectByName(only);
        if (keep) {
          keep.position.set(0, 0, 0);
          holder.add(keep);
          return;
        }
      }
      holder.add(m);
    })
    .catch((e) => console.warn('No se pudo cargar el modelo', id, e));
  return holder;
}

/** Material PBR de Poly Haven (difuso, normal y ARM = oclusión/rugosidad/metal). */
export function pbrMaterial(id: string, repeat: [number, number], o: { color?: string; normalScale?: number; envIntensity?: number } = {}): THREE.MeshStandardMaterial {
  const load = (name: string, srgb: boolean) => {
    const t = texLoader.load(`${BASE}textures/${id}/${name}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const arm = load('arm', false);
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? '#ffffff',
    map: load('diff', true),
    normalMap: load('nor', false),
    roughnessMap: arm,
    metalnessMap: arm,
    aoMap: arm,
    roughness: 1,
    metalness: 1,
    envMapIntensity: o.envIntensity ?? 1,
  });
  m.normalScale.setScalar(o.normalScale ?? 1);
  return m;
}

/** Mapa de entorno a partir de un HDRI (reflejos e iluminación indirecta realistas). */
export function loadEnvironment(id: string): Promise<THREE.Texture> {
  let p = envCache.get(id);
  if (!p) {
    p = track(
      new RGBELoader().loadAsync(`${BASE}hdri/${id}.hdr`).then((t) => {
        if (!pmrem) throw new Error('initAssets no se llamó');
        const env = pmrem.fromEquirectangular(t).texture;
        t.dispose();
        return env;
      }),
    );
    envCache.set(id, p);
  }
  return p;
}

/** Aplica un HDRI a la escena como iluminación (y opcionalmente como fondo difuminado). */
export function applyEnvironment(scene: THREE.Scene, id: string, intensity = 1, background = false): void {
  loadEnvironment(id)
    .then((env) => {
      scene.environment = env;
      scene.environmentIntensity = intensity;
      if (background) {
        scene.background = env;
        scene.backgroundBlurriness = 0.4;
        scene.backgroundIntensity = 0.6;
      }
    })
    .catch((e) => console.warn('No se pudo cargar el HDRI', id, e));
  void renderer;
}
