import { Registry } from '../sim/World';
import { registerCommon } from './components';
import { registerWorkshop } from './workshop';
import { registerKitchen } from './kitchen';
import { registerEngineAndBike } from './engine';
import { registerHouse } from './house';
import { registerMarket } from './market';
import { registerFactory } from './factory';
import { registerFirstAid } from './firstaid';
import { registerElectronics } from './electronics';
import { registerBusiness } from './business';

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
    initial: { scene: 'ciudad', handsClean: false, washedHands: false, gloves: false, ppe: false, hour: 9 },
    actions: [],
  });
  registerWorkshop(reg);
  registerKitchen(reg);
  registerEngineAndBike(reg);
  registerHouse(reg);
  registerMarket(reg);
  registerFactory(reg);
  registerFirstAid(reg);
  registerElectronics(reg);
  registerBusiness(reg);
  return reg;
}
