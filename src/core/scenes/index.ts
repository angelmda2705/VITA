import { World } from '../sim/World';
import { createRegistry } from '../library';
import { tallerBay2Instances, tallerInstances } from './taller';
import { extraInstances } from './extra';
import { cocinaInstances } from './cocina';
import { ciudadInstances } from './ciudad';

export function createWorld(): World {
  const w = new World(createRegistry());
  w.add({ id: 'player', arch: 'player', loc: { t: 'world', scene: 'ciudad', p: [0, 0, 0] } });
  w.addAll(tallerInstances());
  w.addAll(tallerBay2Instances());
  w.addAll(cocinaInstances());
  w.addAll(ciudadInstances());
  w.addAll(extraInstances());
  return w;
}
