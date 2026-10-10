import { World } from '../sim/World';
import { createRegistry } from '../library';
import { tallerInstances } from './taller';
import { cocinaInstances } from './cocina';
import { ciudadInstances } from './ciudad';

export function createWorld(): World {
  const w = new World(createRegistry());
  w.add({ id: 'player', arch: 'player', loc: { t: 'world', scene: 'ciudad', p: [0, 0, 0] } });
  w.addAll(tallerInstances());
  w.addAll(cocinaInstances());
  w.addAll(ciudadInstances());
  return w;
}
