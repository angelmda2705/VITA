# Geografía: qué es real y qué no

La región inicial está **inspirada** en Tampico y Ciudad Madero, Tamaulipas: una zona costera del Golfo de México con laguna, río, puerto, centro histórico e industria. **No se usaron datos cartográficos.** Ninguna calle, edificio o empresa de VITA es una réplica.

Cada zona declara una categoría (`src/core/world/cityLayout.ts`), visible en los carteles azules de la ciudad y en el mapa:

| Categoría | Significado |
|---|---|
| 1. Geografía real | Datos geográficos verificados. **Ninguna zona de esta versión es de esta categoría.** |
| 2. Basado en referencias reales | El *tipo* de lugar existe en la región (playa del Golfo, puerto, laguna, zona industrial), pero su forma, tamaño y ubicación son inventados. |
| 3. Reconstrucción aproximada | Reinterpretación estilizada: el centro de estilo histórico y la ribera sur. |
| 4. Ficticio para el aprendizaje | Barrio de Oficios, Colonia Las Palmas y todos los interiores. |

| Zona | Categoría |
|---|---|
| Centro (estilo histórico) | 3 |
| Barrio de Oficios | 4 |
| Colonia Las Palmas | 4 |
| Parque de la Laguna | 2 |
| Zona Industrial | 2 |
| Playa y malecón | 2 |
| Puerto | 2 |
| Ribera sur | 3 |

- **Calles:** todas están marcadas como ficticias (`fictional: true`), por ejemplo Av. del Golfo, Calle de los Oficios y Malecón.
- **Interiores:** el Taller VITA, la Cocina Escuela La Jaiba, el Súper del Golfo, la Fábrica VITA y los demás son lugares inventados.
- **Personajes:** son ficticios.

Para incorporar geografía real (categoría 1) se necesitaría:

- una fuente con licencia compatible (por ejemplo, OpenStreetMap con atribución);
- una conversión a coordenadas locales;
- una revisión del resultado.

Esa conversión no está implementada.
