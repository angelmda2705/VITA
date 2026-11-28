# Dirección artística

## Versión profesional (taller y cambio de llanta)

La experiencia principal pasó de un estilo de juguete a un **simulador realista**:

- **Iluminación real:** HDRI de un taller automotriz (Poly Haven, CC0) como iluminación indirecta y reflejos; luminarias fluorescentes con luces de área; sombras suaves; oclusión ambiental (GTAO) y respuesta tonal fotográfica (AgX).
- **Materiales PBR reales:** piso de concreto de taller y muros de yeso pintado con mapas de color, normales, rugosidad y oclusión.
- **Objetos fotoescaneados:** 20 modelos CC0 (caja de herramientas, estantes, tambos, llantas usadas, extintores, llaves, carritos…). Ver `public/assets/CREDITS.md`.
- **Auto VITA-1 modelado por secciones** (técnica de "loft" como en el modelado automotriz): superficies continuas, pintura con barniz (clearcoat), cristales, faros, y una **rueda detallada** con dibujo, leyenda en el costado, rin de aleación de 5 rayos dobles, disco de freno, caliper y espárragos.
- **Interfaz de producto:** tipografía Manrope/Inter, portada con recorrido cinematográfico del taller, introducción en 3 pasos y reporte de evaluación con anillo de puntuación.

**Pendiente para la siguiente iteración:** los personajes siguen siendo estilizados (cápsulas). Para igualar el realismo del taller se recomienda el paquete CC0 *Universal Base Characters* + *Universal Animation Library* de Quaternius (ver LIMITATIONS.md: hay que descargarlo a mano desde itch.io). Las demás experiencias (cocina, casa, súper, etc.) conservan el estilo anterior hasta que se migren al mismo estándar.



**Objetivo:** un 3D estilizado, vibrante y coherente. Formas redondeadas, paleta saturada pero armonizada, personajes expresivos (ojos grandes, cejas, gestos), vegetación estilizada e iluminación cálida.

## Cómo se logra sin recursos externos

- **Modelado procedural con primitivas redondeadas:** cajas con bisel (`RoundedBoxGeometry`), tornos, toros, cápsulas y tubos por curvas. Todo se construye en código (`src/game/models/`), así que no hay descargas.
- **Texturas pintadas en canvas:** asfalto, azulejo de talavera, papel picado, letreros, etiquetas, protoboard, diagramas y pizarrones.
- **Materiales PBR suaves:**
  - Luz de borde (*rim light*) inyectada en el shader para separar siluetas.
  - Materiales emisivos que se encienden de noche.
  - Tonemapping ACES y *bloom*.
  - Sombras suaves PCF que siguen al jugador.
- **Ciclo día/noche:** cielo por shader con paleta por hora, nubes y estrellas.
- **Rendimiento:** la geometría estática se fusiona por color de vértice, los personajes y autos se "hornean" en pocos meshes, la vegetación usa instancias y los objetos lejanos se ocultan.

## Limitaciones del modelado (documentadas)

Las primitivas son un **medio**, no el resultado final deseado. Para una calidad tipo AAA faltaría:

1. **Modelos hechos por artistas** (glTF con texturas, *normal maps* y LOD), sobre todo para:
   - personajes (topología para deformación, ropa con pliegues, rostros);
   - el auto VITA-1, el motor (bloque, cigüeñal y culata con detalle real) y la bicicleta;
   - el maniquí de RCP, el DEA, el multímetro y los productos del súper (empaques con marca ficticia).
2. **Animación esquelética** con *rig* y clips (caminar, agacharse, girar una llave, comprimir el pecho). Hoy las poses se interpolan por articulación.
3. **Fachadas e interiores** con más variación: molduras coloniales del centro, rejas, toldos, desgaste, letreros con iluminación.
4. **Efectos:** agua con espuma, partículas de vapor, humo y chispas más ricas, y sombras de contacto (AO).
5. **Sonido grabado:** hoy todo el audio se sintetiza con WebAudio.

La arquitectura facilita reemplazar cualquier modelo. Cada vista se crea a partir del nombre del modelo del arquetipo (`createView` / `createExtraView`), así que basta con devolver un glTF cargado manteniendo los mismos puntos de anclaje: zócalos, contenedores y piezas animadas.
