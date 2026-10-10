# Arquitectura de VITA

```
src/
  core/            ← lógica pura y determinista (sin Three.js ni DOM; probada con Vitest)
    sim/           motor de objetos: tipos, World, Registry
    library/       arquetipos reutilizables por dominio (taller, cocina, motor, casa, súper, fábrica, auxilios, electrónica, negocios)
    scenes/        instancias de cada escena (qué objeto, dónde, con qué parámetros)
    activities/    definiciones de misiones + ActivityRuntime (pasos, guardias, peligros, evaluación)
    learning/      mapa de habilidades y perfil (dominio ≠ completar)
    instructor/    contexto del instructor + instructor local por reglas
    generator/     esquema de misión, catálogo, validación, conversión y ensayo en seco
    knowledge/     Atlas del Saber: entradas, cursos y guías de oficios
    persistence/   formato y lectura/escritura de partidas
    world/         trazado de la ciudad (zonas con categoría geográfica)
  game/            ← capa 3D (Three.js): solo LEE la simulación
    art/           materiales, texturas procedurales, geometría y fusión de lotes
    env/           cielo, sol, nubes, agua, ciclo día/noche
    models/        modelos estilizados (personajes, vehículos, edificios, utilería)
    views/         una vista por instancia de la simulación (ViewManager sincroniza)
    world/         ciudad, interiores, colisiones, peatones y tráfico
    player/        jugador y cámara (3.ª/1.ª persona, enfoque, colisión de cámara)
    Game.ts        orquestación: escenas, interacción, actividades, IA, guardado
  ui/              ← HUD, menús, paneles, accesibilidad (DOM)
server/            ← proxy de IA (credenciales solo aquí) y guardado en archivo
e2e/               ← pruebas de aceptación en Chromium
tests/             ← pruebas unitarias de la simulación
```

## Motor de objetos

- **Arquetipo** (`Archetype`): datos que describen un tipo de objeto, como su estado inicial, sus acciones y sus sistemas continuos. Se arma con componentes reutilizables (`examine`, `pickable`, `openable`, `storable`, `socketPlace`, `talk`).
- **Instancia**: un objeto concreto con `id`, `state`, `loc` y `params`. Su ubicación (`loc`) puede ser `world`, `inv`, `slot`, `in` o `gone`.
- **Acción** (`ActionDef`) con estos campos:
  - `visible`: si aparece en el menú.
  - `requires`: reglas físicas o de procedimiento. Si falla, explica el motivo y registra un error tipificado: herramienta, orden, seguridad, higiene, identificación, procedimiento, física o concepto.
  - `choice`: decisión o identificación con retroalimentación.
  - `effects`: transiciones explícitas.
- **Condiciones**: DSL declarativo (`st`, `equipped`, `has`, `loc`, `slotted`, `count`, `fn`, `all`, `any`, `not`). Los predicados con nombre (`fn`) y los efectos (`fx`) se registran en el `Registry`.
- **Sistemas continuos**: calor del sartén, cocción, secado del pegamento, goteo de la llave, total del carrito, circuito eléctrico (ley de Ohm), etc. Corren en `World.tick(dt)`.
- `World.perform()` aplica, en orden: guardias de la actividad → requisitos → decisión → efectos. Cada intento queda en el registro, y la evaluación se calcula **solo** a partir de ese registro y del estado.

La IA no puede modificar el estado. El instructor recibe un resumen del contexto real (lugar, objetos cercanos y su estado, objeto en mano, pasos hechos, errores, nivel y objetivo) y tiene prohibido inventar el estado del mundo.

## Actividades

`ActivityDef` contiene:

- Pasos, cada uno con su criterio de finalización: estado (`cond`), acciones registradas (`did`) o eventos.
- Orden (`after`), pistas progresivas, guardias (bloqueos de procedimiento), peligros (detienen la misión hasta corregirse), cuestionario de comprensión, errores comunes, aviso de seguridad y una función de resultado.

`ActivityRuntime` maneja los modos, las pistas, la ayuda automática en práctica, la evaluación ponderada y la instantánea/restauración. Al iniciar una actividad, los objetos que el jugador traía de otra regresan a su lugar.

## Generador de misiones

`MissionSpec` (JSON) → `validateMission` (lista blanca: objetos, acciones y escenas existentes) → `specToActivity` (reutiliza las guardias y peligros de la escena) → `dryRun` (un jugador automático debe poder completarla) → se habilita.

La IA solo propone datos. Si la validación falla, se reintenta una vez pasándole los errores. Si la habilidad no se puede simular con los componentes existentes, el generador lo dice y ofrece alternativas.

## Capa 3D

- `ViewManager` crea una vista por instancia según `archetype.model` y la coloca según su ubicación: mundo, zócalo (`placeOccupant`), contenedor (`contentSlot`) o mano (`hold`). Las vistas solo leen el estado; por ejemplo, el LED brilla según la corriente calculada por el sistema `circuit`.
- `StaticBatcher` fusiona la geometría estática por material y por color de vértice. `bakeTree` fusiona personajes y autos.
- Las sombras siguen al jugador y la vegetación usa instancias. Los peatones y autos lejanos se ocultan.

## Persistencia

- La partida se guarda en `localStorage` (`vita.save.v1`) y, si el servidor está disponible, también en `server/data/`.
- Incluye el estado del mundo, el inventario, la actividad en curso (instantánea), el perfil, las misiones generadas, la escena y la posición.
- Los ajustes van en `vita.settings.v1`.
