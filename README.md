# VITA: Virtual Interactive Training Atlas

VITA es un mundo 3D estilizado y explorable para **aprender oficios haciendo**. Se inspira en Tampico y Ciudad Madero (Tamaulipas), pero el trazado es ficticio: ver [docs/GEOGRAPHY.md](docs/GEOGRAPHY.md). Caminas por la ciudad, entras a talleres, cocinas, tiendas y fábricas, tomas herramientas y operas objetos con estado. Un motor de simulación determinista decide qué pasa. Un instructor (con IA o con reglas locales) te explica qué es cada cosa, por qué se hace cada paso y en qué te equivocaste.

> **Aviso:** VITA es una herramienta educativa. No sustituye la capacitación práctica supervisada, los manuales de los fabricantes ni los cursos acreditados (por ejemplo, de primeros auxilios). Las insignias son internas y **no son una certificación oficial**.

## Experiencia principal: cambiar una llanta, con tus manos

- **Taller realista:** iluminación de un taller real (HDRI), piso y muros con materiales PBR, 20 objetos fotoescaneados (licencia CC0, Poly Haven), oclusión ambiental y sombras suaves.
- **Auto VITA-1 detallado:** carrocería modelada por secciones con pintura de barniz, cristales y una rueda con dibujo, rin de aleación, disco de freno y caliper.
- **Gestos medidos (lo innovador):** aflojar un birlo, subir el gato y dar el apriete final se hacen **arrastrando en círculo**, como con la herramienta real. En el apriete, un medidor muestra el **par en N·m**. Hay que soltar en la franja verde (100–120 N·m). Con menos par, el birlo se rechaza; con más, la evaluación lo registra como exceso. El par medido de cada birlo aparece en el reporte final.
- **Portada de producto:** acceso directo a la práctica guiada, introducción en 3 pasos y reporte con anillo de puntuación y métricas.

Los gestos se pueden desactivar en Ajustes (para usar clics), o hacer con la tecla Espacio en lugar del ratón.

## Qué puedes hacer

| Lugar | Actividad (misión) | Qué se aprende |
|---|---|---|
| Taller Mecánico VITA | **Cambiar una llanta** (20 pasos) | Seguridad, calzas, punto de elevación, secuencia en estrella, apriete |
| Taller · bahía 2 | **Ensamblar un motor de 4 cilindros** (19 pasos) | Componentes, orden de ensamble, sincronización, ciclo de 4 tiempos |
| Taller · bahía 2 | **Reparar una ponchadura de bicicleta** (17 pasos) | Freno en V, cierre rápido, localizar fuga, parchar, inflar |
| Cocina Escuela La Jaiba | **Huevos a la mexicana** | Higiene, corte, medición, control del calor (modelo térmico) |
| Casa Interactiva | **Reparar una llave que gotea** | Llave de paso, presión, empaques y qué NO reparar (electricidad) |
| Súper del Golfo | **Mandado con presupuesto** | Lista, precio unitario, calidad del producto y presupuesto |
| Fábrica VITA | **Control de calidad y mejora continua** | Inspección, hoja de verificación, Pareto, causa raíz y PDCA |
| Centro de Primeros Auxilios | **RCP y uso del DEA** | Escena segura, valoración, 911, compresiones y DEA |
| Taller de Electrónica | **Encender un LED con la ley de Ohm** | Cálculo, polaridad, multímetro y consecuencias simuladas (LED quemado) |
| Centro de Negocios | **Cotizar y negociar un servicio** | Costos, margen, honestidad, negociación y registro de utilidad |

Cada actividad tiene modo **guiado**, **práctica** y **desafío**, una evaluación por criterios (orden, herramientas, identificación, seguridad, errores, resultado y comprensión) y se puede repetir: los objetos vuelven a su estado inicial.

Además:

- **Atlas del Saber** (tecla `K`): explica qué es cada objeto en tres niveles (básico, cómo funciona y técnico). Incluye cursos como *Cómo funciona y cómo se construye un motor* y 16 guías de oficios.
- **"Explícame cualquier oficio"**: si un oficio no está en el catálogo, la IA genera una guía. Sin IA, se usa una plantilla genérica claramente marcada.
- **Generador de misiones** (`N`): crea misiones nuevas como datos validados contra los objetos y acciones existentes, con un ensayo en seco automático. Nunca ejecuta código arbitrario.
- **Perfil y mapa de habilidades** (`P`): el dominio no es lo mismo que completar. Se exige al menos un desafío limpio (≥85 puntos, sin errores de seguridad y comprensión ≥75 %).

## Requisitos

- Windows 10/11, macOS o Linux
- Node.js 20 o superior (en Windows, instálalo desde https://nodejs.org)
- Un navegador con WebGL2 (Chrome, Edge, Firefox o Safari recientes)

## Instalación y ejecución

```bash
npm install
npm run dev          # servidor de IA/guardado (8787) + Vite (5173) → http://localhost:5173
```

Producción:

```bash
npm run build
npm start            # sirve dist/ y la API en http://localhost:8787
```

Pruebas:

```bash
npm test                                             # pruebas unitarias de la simulación (Vitest)
npm run typecheck
BASE_URL=http://localhost:5173 node e2e/smoke.mjs        # criterios de aceptación con teclado y ratón reales
BASE_URL=http://localhost:5173 node e2e/experiences.mjs  # completa las 8 actividades nuevas en el navegador
BASE_URL=http://localhost:5173 node e2e/scenes.mjs       # recorre todos los interiores y toma capturas
```

Los recursos 3D (≈48 MB) vienen incluidos en `public/assets`; `node scripts/fetch-assets.mjs` los vuelve a descargar de Poly Haven.

Las pruebas E2E usan `playwright-core` con el Chromium del sistema (WebGL por software). Las capturas quedan en `e2e/out/`.

## Configurar la IA (opcional)

Las credenciales **solo viven en el servidor**. El navegador nunca recibe la clave: llama a `/api/instructor`, `/api/generate-mission` y `/api/trade-guide`, y el servidor reenvía la solicitud a la API de Claude.

```bash
export ANTHROPIC_API_KEY=sk-ant-...     # o ANTHROPIC_AUTH_TOKEN
export VITA_MODEL=claude-opus-5-5       # opcional (valor por defecto)
npm run dev
```

En Windows (PowerShell):

```powershell
$env:ANTHROPIC_API_KEY = "sk-ant-..."
npm run dev
```

- `VITA_AI=0` desactiva la IA aunque haya credenciales.
- Sin credenciales, todo funciona con el **instructor local por reglas** y el **generador por plantillas**. La interfaz indica "Local".
- El servidor activa el *fallback* del lado del servidor (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`). Si el modelo principal rechaza una solicitud, la API la reintenta con un modelo alterno. Una negativa definitiva se maneja como respuesta "no disponible", y la IA nunca decide el estado físico del mundo.
- Límite de 30 solicitudes por minuto por IP.

## Controles (configurables en Ajustes)

| Acción | Tecla |
|---|---|
| Moverse / correr | `WASD` / `Shift` |
| Cámara | ratón (arrastrar o bloqueo de puntero) |
| Interactuar / menú de acciones | `E` (números 1–9 para elegir) |
| Siguiente objeto cercano | `Tab` |
| ¿Qué es esto? | `Q` |
| Vista cercana (apuntar con el ratón) | `F` |
| Soltar objeto | `G` |
| 1.ª / 3.ª persona | `V` |
| Instructor, misiones, mapa, progreso, atlas, generador, inventario | `H`, `J`, `M`, `P`, `K`, `N`, `I` |
| Pausa | `Esc` |

También hay controles táctiles en pantallas pequeñas, alto contraste, reducción de movimiento, tamaño de texto y nivel de explicación.

## Documentación

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): capas, motor de objetos, actividades, IA y persistencia
- [docs/LIMITATIONS.md](docs/LIMITATIONS.md): qué está simplificado, qué falta y qué no se afirma
- [docs/GEOGRAPHY.md](docs/GEOGRAPHY.md): qué es real, qué es aproximado y qué es ficticio
- [docs/ART.md](docs/ART.md): dirección artística y límites del modelado procedural
