// Descarga los recursos CC0 de Poly Haven (https://polyhaven.com, licencia CC0) a public/assets.
// Uso: node scripts/fetch-assets.mjs   (los archivos ya vienen incluidos en el repositorio;
// este script sirve para regenerarlos o cambiar la resolución).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets');
const RES = process.env.VITA_RES || '1k';

export const MODELS = [
  'metal_tool_chest', 'metal_toolbox', 'steel_frame_shelves_01', 'oil_tin', 'Barrel_01', 'cardboard_box_01',
  'mounted_fluorescent_lights', 'korean_fire_extinguisher_01', 'old_tyre', 'ratchet_wrench', 'combination_wrench',
  'small_oil_can_01', 'garden_gloves_01', 'hand_truck', 'plastic_crate_01', 'lubricant_spray', 'metal_jerrycan',
  'industrial_storage_cart', 'measuring_tape_01', 'screwdriver',
];
export const TEXTURES = ['garage_floor', 'painted_plaster_wall', 'corrugated_iron', 'rubber_tiles'];
export const HDRIS = ['autoshop_01'];

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}
async function save(file, url) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) return;
  fs.writeFileSync(file, await get(url));
}

async function main() {
  for (const id of MODELS) {
    const files = JSON.parse((await get(`https://api.polyhaven.com/files/${id}`)).toString());
    const g = files.gltf?.[RES]?.gltf;
    if (!g) {
      console.warn('sin glTF', id);
      continue;
    }
    const dir = path.join(OUT, 'models', id);
    await save(path.join(dir, path.basename(g.url)), g.url);
    for (const [rel, inc] of Object.entries(g.include ?? {})) await save(path.join(dir, rel), inc.url);
    console.log('modelo', id);
  }
  for (const id of TEXTURES) {
    const files = JSON.parse((await get(`https://api.polyhaven.com/files/${id}`)).toString());
    for (const [key, name] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['arm', 'arm']]) {
      const f = files[key]?.[RES]?.jpg;
      if (f) await save(path.join(OUT, 'textures', id, `${name}.jpg`), f.url);
    }
    console.log('textura', id);
  }
  for (const id of HDRIS) {
    const files = JSON.parse((await get(`https://api.polyhaven.com/files/${id}`)).toString());
    const f = files.hdri?.[RES]?.hdr;
    await save(path.join(OUT, 'hdri', `${id}.hdr`), f.url);
    console.log('hdri', id);
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
