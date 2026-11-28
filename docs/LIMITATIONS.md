# Limitaciones conocidas (honestas)

## Estado de la versión profesional

- Solo el **taller y el cambio de llanta** están al nuevo estándar realista (iluminación HDRI, materiales PBR, objetos fotoescaneados, auto detallado y gestos medidos). Las otras nueve prácticas funcionan, pero conservan el estilo visual anterior.
- **Personajes:** siguen siendo estilizados. Los personajes humanos animados CC0 de Quaternius se distribuyen por itch.io, cuya descarga automatizada no está permitida en este entorno; hay que descargar el paquete *Universal Base Characters* manualmente.
- **Auto:** no se encontró un modelo de auto realista con licencia libre utilizable; el VITA-1 está modelado por código (proporciones y materiales realistas, pero sin el detalle de un modelo hecho por un artista).
- **Gestos:** el par se calcula a partir del ángulo girado después de asentar el birlo (1.25 N·m por grado); es un modelo didáctico, no la curva real de un birlo. Se pueden desactivar en Ajustes para usar clics.
- **Rendimiento:** el taller realista es más pesado (texturas, luces de área, oclusión ambiental). En calidad "Baja" se desactivan la oclusión ambiental y las luces de área.

## Realismo de la simulación

- Las físicas son **reglas explícitas**, no una simulación física continua.
  - El auto no tiene masa ni suspensión real: la elevación es un valor discreto.
  - El modelo térmico de la cocina es simplificado y acelerado.
  - El circuito LED usa la ley de Ohm con una caída fija de 2 V.
- Los tiempos están acelerados. Por ejemplo, el pegamento del parche seca en 20 s y la cocción toma segundos.
- **Motor:** el ensamble es didáctico. No incluye medición de holguras, pares reales, sellos ni secuencias de un manual específico.
- **RCP:** practicas con un maniquí virtual. El ritmo y la profundidad se eligen como decisiones, no se miden con sensores. No sustituye un curso acreditado.
- **Negocios:** las cifras son ficticias y no se tratan impuestos (IVA/ISR) ni facturación.
- **Súper:** los precios son ficticios.
- **Electricidad del hogar:** VITA enseña a reconocer el riesgo y cortar el circuito. Deliberadamente **no** simula reparaciones eléctricas.
- Las guías de oficios generadas por IA se marcan como tales y no tienen revisión humana. La guía genérica sin IA es una plantilla.

## Contenido y alcance

- Hay 10 actividades curadas. El generador solo combina objetos y acciones existentes. No puede crear objetos nuevos ni "enseñar cualquier cosa" con simulación. Para eso existe la explicación en texto del Atlas y del instructor.
- **Ciudad:**
  - Los peatones siguen rutas fijas y los autos van por circuitos de carril. No hay semáforos ni cruces con prioridad.
  - Los horarios solo afectan a las puertas del súper y del centro de negocios.
  - Los peatones no tienen rutinas de trabajo dentro de los edificios.
- No hay multijugador ni cuentas de usuario. El guardado del servidor usa una sola ranura (`default`).
- La interfaz está en español. No hay localización a otros idiomas.

## Técnicas

- Rendimiento: con WebGL por software (pruebas sin GPU) se obtienen ~6–10 FPS. En hardware normal es fluido. El ajuste "Calidad" reduce sombras y resolución.
- El minimapa muestra la ciudad incluso dentro de los interiores.
- No hay pruebas automáticas de rendimiento en dispositivos móviles reales. Los controles táctiles son básicos.
- Las pruebas E2E de las actividades nuevas (`e2e/experiences.mjs`) usan las acciones del juego directamente. Las teclas y el ratón reales se prueban en `e2e/smoke.mjs`, con el cambio de llanta y la receta.

## Lo que VITA no afirma

- No otorga certificaciones oficiales; sus insignias son internas.
- No reproduce calles, edificios ni empresas reales (ver [GEOGRAPHY.md](GEOGRAPHY.md)).
- No garantiza que un procedimiento sea válido para tu vehículo, tu casa o tu equipo. Consulta siempre el manual y a profesionales.
