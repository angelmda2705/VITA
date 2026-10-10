import { Registry } from '../sim/World';
import { registerCommon } from './components';
import { registerWorkshop } from './workshop';
import { registerKitchen } from './kitchen';

/** Construye la biblioteca completa de arquetipos, sistemas y reglas de VITA. */
export function createRegistry(): Registry {
  const reg = new Registry();
  registerCommon(reg);
  reg.arch({
    id: 'player',
    name: 'Tú',
    description: 'La persona que aprende.',
    tags: ['player'],
    model: 'none',
    initial: { scene: 'ciudad', handsClean: false, washedHands: false, gloves: false, hour: 9 },
    actions: [],
  });
  registerWorkshop(reg);
  registerKitchen(reg);
  return reg;
}
