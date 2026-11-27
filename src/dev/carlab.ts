// Laboratorio de modelos: muestra el auto profesional con iluminación HDRI (solo desarrollo).
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCarPro } from '../game/models/carPro';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 100);
const view = new URLSearchParams(location.search).get('v') ?? 'front';
const VIEWS: Record<string, [number, number, number, number, number, number]> = {
  front: [-3.6, 1.6, -4.2, 0, 0.7, 0],
  side: [-5.5, 1.2, 0.2, 0, 0.7, 0],
  rear: [3, 1.8, 4.6, 0, 0.8, 0.6],
  wheel: [-1.9, 0.6, -1.6, -0.76, 0.32, -1.25],
};
const v = VIEWS[view] ?? VIEWS.front;
cam.position.set(v[0], v[1], v[2]);
const controls = new OrbitControls(cam, canvas);
controls.target.set(v[3], v[4], v[5]);
controls.update();
const pm = new THREE.PMREMGenerator(renderer);
new RGBELoader().load('/assets/hdri/autoshop_01.hdr', (t) => {
  const env = pm.fromEquirectangular(t).texture;
  scene.environment = env;
  scene.background = env;
  scene.backgroundBlurriness = 0.35;
  (window as unknown as { ready: boolean }).ready = true;
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: '#7d7f82', roughness: 0.7 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const sun = new THREE.DirectionalLight('#ffffff', 1.5);
sun.position.set(-3, 6, -2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 6;
scene.add(sun);
const car = buildCarPro('#e85d04', { training: true });
if (new URLSearchParams(location.search).has('open')) car.trunkLid.rotation.x = -1.25;
scene.add(car.root);
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, cam);
});
