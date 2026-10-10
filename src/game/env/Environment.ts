import * as THREE from 'three';
import { mat, setNight } from '../art/materials';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Cielo estilizado: gradiente, disco solar con halo, estrellas y nubes "algodón". */
export class Environment {
  readonly sky: THREE.Mesh;
  readonly sun = new THREE.DirectionalLight('#fff2d6', 3.2);
  readonly hemi = new THREE.HemisphereLight('#bfe3ff', '#7a6a4f', 1.1);
  readonly fill = new THREE.AmbientLight('#ffffff', 0.15);
  readonly clouds = new THREE.Group();
  readonly stars: THREE.Points;
  private skyMat: THREE.ShaderMaterial;
  private cloudMat: THREE.MeshStandardMaterial;
  /** Hora del día 0–24. */
  hour = 9;
  night = 0;
  readonly fogColor = new THREE.Color();
  outdoor = true;
  private cloudDrift = 0;

  constructor(private scene: THREE.Scene) {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        zenith: { value: new THREE.Color('#3f8de0') },
        horizon: { value: new THREE.Color('#bfe6ff') },
        ground: { value: new THREE.Color('#a9d3e8') },
        sunDir: { value: new THREE.Vector3(0, 1, 0) },
        sunColor: { value: new THREE.Color('#fff2c4') },
        sunSize: { value: 0.9992 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `
        uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunSize;
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = h > 0.0 ? mix(horizon, zenith, pow(clamp(h,0.0,1.0), 0.55)) : mix(horizon, ground, clamp(-h*4.0,0.0,1.0));
          float sd = dot(d, normalize(sunDir));
          float halo = pow(max(sd, 0.0), 24.0) * 0.45 + pow(max(sd,0.0), 4.0)*0.12;
          col += sunColor * halo;
          float disc = smoothstep(sunSize, sunSize + 0.0004, sd);
          col = mix(col, sunColor * 1.6, disc);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -45;
    sc.right = 45;
    sc.top = 45;
    sc.bottom = -45;
    sc.near = 1;
    sc.far = 260;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target, this.hemi, this.fill);

    // Nubes estilizadas: racimos de esferas aplanadas.
    this.cloudMat = mat('#ffffff', { rough: 1, emissive: '#ffffff', emissiveIntensity: 0.25, rim: false });
    // Todas las nubes en una sola malla (una llamada de dibujo); la capa entera se desplaza.
    const puffs: THREE.BufferGeometry[] = [];
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 120 + rnd() * 380;
      const cx = Math.cos(a) * r;
      const cy = 95 + rnd() * 70;
      const cz = Math.sin(a) * r;
      const n = 4 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const g = new THREE.IcosahedronGeometry(1, 2);
        const s = 6 + rnd() * 9;
        g.scale(s * 1.3, s * 0.75, s);
        g.translate(cx + (k - n / 2) * 7 + rnd() * 4, cy + rnd() * 3, cz + rnd() * 6 - 3);
        puffs.push(g);
      }
    }
    const cloudMesh = new THREE.Mesh(mergeGeometries(puffs)!, this.cloudMat);
    cloudMesh.frustumCulled = false;
    this.clouds.add(cloudMesh);
    scene.add(this.clouds);

    // Estrellas.
    const sg = new THREE.BufferGeometry();
    const pts: number[] = [];
    for (let i = 0; i < 900; i++) {
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(rnd() * 0.95);
      pts.push(Math.sin(ph) * Math.cos(th) * 800, Math.cos(ph) * 800, Math.sin(ph) * Math.sin(th) * 800);
    }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    scene.fog = new THREE.Fog('#bfe6ff', 70, 330);
  }

  /** Paleta del cielo por hora (fotogramas clave interpolados). */
  private static KEYS: { h: number; zen: string; hor: string; sun: string; si: number; hemi: number; sky: string; gnd: string }[] = [
    { h: 0, zen: '#0b1026', hor: '#1d2b4f', sun: '#7d8fd6', si: 0.25, hemi: 0.35, sky: '#4b5d9a', gnd: '#1c1a2a' },
    { h: 5, zen: '#14193a', hor: '#3a3d6b', sun: '#8d8fd6', si: 0.3, hemi: 0.4, sky: '#5763a0', gnd: '#25213a' },
    { h: 6.3, zen: '#4a6fb5', hor: '#ffb38a', sun: '#ffb070', si: 1.4, hemi: 0.7, sky: '#ffcba4', gnd: '#6a5a4a' },
    { h: 8, zen: '#3f8de0', hor: '#cfe9ff', sun: '#fff0d0', si: 2.9, hemi: 1.05, sky: '#bfe3ff', gnd: '#7a6a4f' },
    { h: 12, zen: '#2f7fe0', hor: '#bfe6ff', sun: '#fff6e0', si: 3.4, hemi: 1.15, sky: '#c4e6ff', gnd: '#857356' },
    { h: 16.5, zen: '#3a86d8', hor: '#d6ecff', sun: '#ffe8bf', si: 3.0, hemi: 1.05, sky: '#c4e2ff', gnd: '#7d6a4f' },
    { h: 18.3, zen: '#5a5fae', hor: '#ff9e6d', sun: '#ff8a4c', si: 1.6, hemi: 0.75, sky: '#ffb08a', gnd: '#5a4636' },
    { h: 19.4, zen: '#1f2550', hor: '#7d4b78', sun: '#c07aa0', si: 0.45, hemi: 0.45, sky: '#7a6aa8', gnd: '#2a2236' },
    { h: 24, zen: '#0b1026', hor: '#1d2b4f', sun: '#7d8fd6', si: 0.25, hemi: 0.35, sky: '#4b5d9a', gnd: '#1c1a2a' },
  ];

  update(hour: number, focus: THREE.Vector3, dt: number): void {
    this.hour = hour;
    const K = Environment.KEYS;
    let i = 0;
    while (i < K.length - 2 && K[i + 1].h <= hour) i++;
    const a = K[i];
    const b = K[i + 1];
    const t = THREE.MathUtils.clamp((hour - a.h) / (b.h - a.h), 0, 1);
    const lc = (x: string, y: string) => new THREE.Color(x).lerp(new THREE.Color(y), t);
    const u = this.skyMat.uniforms;
    (u.zenith.value as THREE.Color).copy(lc(a.zen, b.zen));
    (u.horizon.value as THREE.Color).copy(lc(a.hor, b.hor));
    (u.ground.value as THREE.Color).copy(lc(a.hor, b.hor)).multiplyScalar(0.85);
    const sunCol = lc(a.sun, b.sun);
    (u.sunColor.value as THREE.Color).copy(sunCol);

    // Trayectoria del sol: sale al este (+x, sobre el Golfo) y se pone al oeste.
    const dayT = (hour - 6) / 12; // 0 al amanecer, 1 al ocaso
    const ang = dayT * Math.PI;
    const isDay = hour > 5.6 && hour < 18.9;
    const dir = isDay
      ? new THREE.Vector3(Math.cos(ang), Math.max(0.08, Math.sin(ang)) * 0.9 + 0.1, -0.35).normalize()
      : new THREE.Vector3(-0.3, 0.8, 0.4).normalize(); // luna
    (u.sunDir.value as THREE.Vector3).copy(dir);
    u.sunSize.value = isDay ? 0.9993 : 0.99965;

    this.sun.color.copy(sunCol);
    this.sun.intensity = THREE.MathUtils.lerp(a.si, b.si, t) * (this.outdoor ? 1 : 0.0);
    this.sun.position.copy(focus).addScaledVector(dir, 120);
    this.sun.target.position.copy(focus);
    this.hemi.color.copy(lc(a.sky, b.sky));
    this.hemi.groundColor.copy(lc(a.gnd, b.gnd));
    this.hemi.intensity = THREE.MathUtils.lerp(a.hemi, b.hemi, t);

    this.night = THREE.MathUtils.clamp(hour < 12 ? (6.6 - hour) / 1.2 : (hour - 18.4) / 1.0, 0, 1);
    setNight(this.night);
    (this.stars.material as THREE.PointsMaterial).opacity = this.night * 0.9;
    this.cloudMat.color.copy(lc(a.hor, '#ffffff').lerp(new THREE.Color('#ffffff'), 0.6 - this.night * 0.4));
    this.cloudMat.emissive.copy(sunCol).multiplyScalar(0.15 + (1 - this.night) * 0.1);

    this.fogColor.copy(u.horizon.value as THREE.Color);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.copy(this.fogColor);

    this.sky.position.copy(focus);
    this.stars.position.copy(focus);
    this.clouds.position.x = focus.x * 0.6;
    this.clouds.position.z = focus.z * 0.6;
    this.cloudDrift = (this.cloudDrift + dt * 1.2) % 400;
    this.clouds.position.x += this.cloudDrift - 200;
  }

  /** Para interiores: oculta cielo y apaga el sol. */
  setOutdoor(outdoor: boolean): void {
    this.outdoor = outdoor;
    this.sky.visible = outdoor;
    this.clouds.visible = outdoor;
    this.stars.visible = outdoor;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = outdoor ? 70 : 60;
      this.scene.fog.far = outdoor ? 330 : 200;
    }
  }
}

/** Agua estilizada con oleaje, espuma y reflejo de cielo. */
export function makeWater(size: number, color = '#1fa3b8', deep = '#0d5f8a'): THREE.Mesh {
  const g = new THREE.PlaneGeometry(size, size, 120, 120);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        time: { value: 0 },
        shallow: { value: new THREE.Color(color) },
        deep: { value: new THREE.Color(deep) },
        skyCol: { value: new THREE.Color('#bfe6ff') },
        night: { value: 0 },
      },
    ]),
    vertexShader: `
      uniform float time; varying vec3 vW; varying float vH;
      #include <fog_pars_vertex>
      void main(){
        vec3 p = position;
        vec4 w = modelMatrix * vec4(p,1.0);
        float h = sin(w.x*0.08 + time*1.1)*0.18 + sin(w.z*0.11 + time*0.8)*0.14 + sin((w.x+w.z)*0.23 + time*1.7)*0.05;
        w.y += h; vH = h; vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float time; uniform vec3 shallow; uniform vec3 deep; uniform vec3 skyCol; uniform float night;
      varying vec3 vW; varying float vH;
      #include <fog_pars_fragment>
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
        float bands = smoothstep(0.82, 1.0, sin(vW.x*0.35 + vW.z*0.2 + time*1.3 + sin(vW.z*0.15+time)*2.0));
        vec3 col = mix(shallow, deep, clamp(0.35 - vH*1.2, 0.0, 1.0));
        col = mix(col, skyCol, fres*0.55);
        col += bands * 0.12 * (1.0 - night*0.7);
        col *= (1.0 - night*0.62);
        gl_FragColor = vec4(col, 0.93);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = false;
  return mesh;
}
