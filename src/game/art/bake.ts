import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from './materials';

/**
 * "Horneado" de jerarquías: fusiona los hijos Mesh directos de cada nodo en una sola
 * malla con colores por vértice (agrupando por rugosidad/metalicidad). Conserva la
 * jerarquía, así que las articulaciones siguen animándose, pero reduce mucho las
 * llamadas de dibujo. Se excluyen mallas con textura, emisivas, transparentes o
 * marcadas con userData.noBake (ojos, boca, luces).
 */
export function bakeTree(root: THREE.Object3D): THREE.Object3D {
  const visit = (node: THREE.Object3D) => {
    const meshes: THREE.Mesh[] = [];
    for (const c of [...node.children]) {
      if ((c as THREE.Mesh).isMesh && eligible(c as THREE.Mesh)) meshes.push(c as THREE.Mesh);
      else visit(c);
    }
    if (meshes.length < 2) return;
    const buckets = new Map<string, THREE.BufferGeometry[]>();
    const props = new Map<string, { r: number; m: number; side: THREE.Side }>();
    for (const m of meshes) {
      const material = m.material as THREE.MeshStandardMaterial;
      const r = Math.round(material.roughness * 4) / 4;
      const mt = Math.round(material.metalness * 4) / 4;
      const key = `${r}|${mt}|${material.side}`;
      m.updateMatrix();
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(m.matrix);
      const col = material.color.clone();
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const list = buckets.get(key) ?? [];
      list.push(g);
      buckets.set(key, list);
      props.set(key, { r, m: mt, side: material.side });
      node.remove(m);
    }
    for (const [key, geos] of buckets) {
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const p = props.get(key)!;
      // El color del material es blanco en espacio lineal: el color real viene del vértice.
      const material = mat('#ffffff', { rough: p.r, metal: p.m, vertexColors: true, side: p.side });
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      node.add(mesh);
    }
  };
  visit(root);
  return root;
}

function eligible(m: THREE.Mesh): boolean {
  if (m.userData.noBake) return false;
  const material = m.material as THREE.MeshStandardMaterial;
  if (!material || Array.isArray(material) || !(material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return false;
  if (material.map || material.transparent || material.vertexColors) return false;
  if (material.emissive && (material.emissive.r + material.emissive.g + material.emissive.b > 0.001)) return false;
  if ((material.userData as { glowBase?: number }).glowBase !== undefined) return false;
  return true;
}
