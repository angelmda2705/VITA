/** Mapa de habilidades: nodos y relaciones de prerrequisito, agrupados por dominio. */
export interface SkillNode {
  id: string;
  name: string;
  domain: string;
  description: string;
  requires: string[];
}

export interface Domain {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export const DOMAINS: Domain[] = [
  { id: 'auto', name: 'Mantenimiento automotriz', color: '#ff7a3d', icon: '🔧' },
  { id: 'cocina', name: 'Cocina', color: '#ffc23d', icon: '🍳' },
  { id: 'motor', name: 'Motores de combustión', color: '#e2554f', icon: '⚙️' },
  { id: 'bici', name: 'Bicicletas', color: '#3dd6c4', icon: '🚲' },
  { id: 'hogar', name: 'Mantenimiento del hogar', color: '#5aa9ff', icon: '🏠' },
  { id: 'compras', name: 'Compras y presupuesto', color: '#7bd86b', icon: '🛒' },
  { id: 'fabrica', name: 'Procesos industriales', color: '#a98bff', icon: '🏭' },
  { id: 'auxilios', name: 'Primeros auxilios', color: '#ff5b8a', icon: '⛑️' },
  { id: 'electronica', name: 'Electrónica', color: '#4fe0ff', icon: '🔌' },
  { id: 'negocios', name: 'Negocios', color: '#f3a6ff', icon: '💼' },
];

const S = (id: string, name: string, description: string, requires: string[] = []): SkillNode => ({
  id,
  name,
  domain: id.split('.')[0],
  description,
  requires,
});

export const SKILLS: SkillNode[] = [
  S('auto.herramientas', 'Herramientas', 'Reconocer, elegir y guardar la herramienta correcta.'),
  S('auto.seguridad', 'Seguridad', 'Lugar seguro, freno, calzas, EPP.'),
  S('auto.componentes', 'Identificación de componentes', 'Rueda, cubo, birlos, puntos de elevación.', ['auto.herramientas']),
  S('auto.elevacion', 'Elevación segura', 'Uso correcto del gato y límites.', ['auto.seguridad', 'auto.componentes']),
  S('auto.desmontaje', 'Desmontaje', 'Aflojar y retirar en orden.', ['auto.componentes', 'auto.seguridad']),
  S('auto.montaje', 'Montaje', 'Instalar y apretar en secuencia.', ['auto.desmontaje']),
  S('auto.inspeccion', 'Inspección final', 'Verificar resultado y presión.', ['auto.montaje']),

  S('cocina.higiene', 'Higiene', 'Manos, verduras, contaminación cruzada.'),
  S('cocina.medicion', 'Medición', 'Cucharas, báscula, cantidades.'),
  S('cocina.corte', 'Corte', 'Uso seguro del cuchillo y tabla.', ['cocina.higiene']),
  S('cocina.calor', 'Control del calor', 'Flama, temperatura, sobrecalentamiento.', ['cocina.higiene']),
  S('cocina.tecnica', 'Técnica culinaria', 'Batir, sofreír, revolver.', ['cocina.corte', 'cocina.calor', 'cocina.medicion']),
  S('cocina.emplatado', 'Servir', 'Emplatar con higiene.', ['cocina.tecnica']),
  S('cocina.limpieza', 'Limpieza', 'Lavar utensilios y superficies.', ['cocina.higiene']),

  S('motor.componentes', 'Componentes del motor', 'Bloque, cigüeñal, pistones, cabeza, distribución.'),
  S('motor.ensamble', 'Secuencia de ensamble', 'Orden correcto de montaje.', ['motor.componentes']),
  S('motor.sincronizacion', 'Sincronización', 'Marcas de tiempo y distribución.', ['motor.ensamble']),
  S('motor.ciclo', 'Ciclo de 4 tiempos', 'Admisión, compresión, expansión, escape.', ['motor.componentes']),

  S('bici.componentes', 'Componentes de la bicicleta', 'Rueda, cámara, llanta, válvula.'),
  S('bici.desmontaje', 'Desmontaje de rueda', 'Palanca de cierre rápido y desmontables.', ['bici.componentes']),
  S('bici.reparacion', 'Reparación de ponchadura', 'Localizar fuga y parchar.', ['bici.desmontaje']),
  S('bici.inflado', 'Inflado', 'Presión correcta.', ['bici.reparacion']),

  S('hogar.seguridad', 'Seguridad doméstica', 'Cortar agua, identificar riesgos eléctricos.'),
  S('hogar.plomeria', 'Plomería básica', 'Llave de paso, empaques, fugas.', ['hogar.seguridad']),
  S('hogar.herramientas', 'Herramientas del hogar', 'Desarmador, llave perica.'),

  S('compras.planeacion', 'Planeación de compras', 'Lista y cantidades.'),
  S('compras.presupuesto', 'Presupuesto', 'No exceder lo disponible.', ['compras.planeacion']),
  S('compras.comparacion', 'Comparar precios', 'Precio unitario.', ['compras.presupuesto']),
  S('compras.seleccion', 'Selección de productos', 'Frescura y calidad.', ['compras.planeacion']),

  S('fabrica.calidad', 'Control de calidad', 'Inspección y criterios de aceptación.'),
  S('fabrica.datos', 'Registro y análisis', 'Hojas de verificación y Pareto.', ['fabrica.calidad']),
  S('fabrica.mejora', 'Mejora continua', 'Causa raíz y acciones.', ['fabrica.datos']),

  S('auxilios.escena', 'Seguridad de la escena', 'Evaluar riesgos antes de actuar.'),
  S('auxilios.valoracion', 'Valoración', 'Respuesta y respiración.', ['auxilios.escena']),
  S('auxilios.ayuda', 'Pedir ayuda', 'Llamar al 911 y pedir un DEA.', ['auxilios.valoracion']),
  S('auxilios.rcp', 'RCP', 'Compresiones de calidad.', ['auxilios.ayuda']),
  S('auxilios.dea', 'Uso del DEA', 'Seguir las indicaciones del desfibrilador.', ['auxilios.rcp']),

  S('electronica.componentes', 'Componentes', 'Resistencia, LED, batería, interruptor.'),
  S('electronica.medicion', 'Medición', 'Uso del multímetro.', ['electronica.componentes']),
  S('electronica.calculo', 'Cálculo (ley de Ohm)', 'Elegir la resistencia adecuada.', ['electronica.componentes']),
  S('electronica.montaje', 'Montaje de circuitos', 'Polaridad y conexiones.', ['electronica.calculo']),

  S('negocios.costos', 'Costos', 'Materiales, mano de obra y margen.'),
  S('negocios.negociacion', 'Negociación', 'Concesiones y acuerdos ganar-ganar.', ['negocios.costos']),
  S('negocios.servicio', 'Servicio al cliente', 'Comunicar con claridad y honestidad.'),
];

export const SKILL_BY_ID = new Map(SKILLS.map((s) => [s.id, s]));

export function domainOf(skill: string): Domain | undefined {
  return DOMAINS.find((d) => d.id === skill.split('.')[0]);
}
