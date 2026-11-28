import type { Course } from './types';

export const COURSES: Course[] = [
  {
    id: 'curso_motor',
    title: 'Cómo funciona y cómo se construye un motor de combustión',
    level: 'avanzado',
    summary:
      'Del principio físico a la fábrica: qué hace cada pieza de un motor de 4 cilindros, cómo se diseña, se funde, se mecaniza, se ensambla y se prueba. Complementa la práctica "Ensamblar un motor didáctico" del taller.',
    keywords: ['motor', 'construir motor', 'pistón', 'cigüeñal', 'combustión', 'mecánica'],
    related: ['motor_combustion', 'torque', 'secuencia_estrella'],
    chapters: [
      {
        title: '1. La idea: calor que empuja',
        body:
          'Un motor de combustión interna aprovecha que un gas caliente se expande. Dentro de un cilindro cerrado se quema una pequeña cantidad de aire mezclado con combustible; la presión empuja un pistón. Un mecanismo biela-manivela convierte ese empuje recto en giro, igual que tus piernas convierten el empuje en giro en los pedales de una bicicleta.',
        keyPoints: ['Energía química → calor → presión → movimiento lineal → giro.', 'La biela y el cigüeñal convierten movimiento recto en rotación.'],
        check: {
          q: '¿Qué pieza convierte el movimiento recto del pistón en giro?',
          options: ['El árbol de levas', 'El cigüeñal (mediante la biela)', 'La bujía'],
          answer: 1,
          explain: 'La biela une al pistón con el cigüeñal, que es una manivela.',
        },
      },
      {
        title: '2. El ciclo de cuatro tiempos (Otto)',
        body:
          '1) Admisión: el pistón baja, la válvula de admisión se abre y entra la mezcla. 2) Compresión: ambas válvulas cerradas, el pistón sube y comprime la mezcla unas 10 veces. 3) Combustión-expansión: la bujía produce una chispa, la mezcla arde y la presión empuja el pistón hacia abajo: es el único tiempo que produce trabajo. 4) Escape: la válvula de escape se abre y el pistón sube expulsando los gases. Cada ciclo ocupa dos vueltas del cigüeñal.',
        keyPoints: ['Admisión → compresión → expansión → escape.', 'Un ciclo = 2 vueltas del cigüeñal = 1 vuelta del árbol de levas.', 'Los motores diésel no usan bujía: comprimen el aire hasta que el combustible se enciende solo.'],
        check: {
          q: '¿En qué tiempo se produce trabajo útil?',
          options: ['Admisión', 'Compresión', 'Combustión-expansión'],
          answer: 2,
          explain: 'Solo la expansión de los gases empuja el pistón; los otros tiempos consumen parte de esa energía.',
        },
      },
      {
        title: '3. Las piezas fijas: bloque, cabeza y cárter',
        body:
          'El bloque es la estructura principal: contiene los cilindros, los conductos de agua (camisa de refrigeración) y los apoyos del cigüeñal (bancadas). La cabeza (culata) cierra los cilindros por arriba y aloja válvulas, bujías y a menudo el árbol de levas. Entre bloque y cabeza va la junta de cabeza, que sella la combustión, el aceite y el refrigerante. Abajo, el cárter guarda el aceite.',
        keyPoints: ['Bloque = esqueleto con cilindros.', 'Cabeza = tapa con válvulas y bujías.', 'Junta de cabeza = sello entre ambos.'],
      },
      {
        title: '4. Las piezas móviles: pistones, bielas y cigüeñal',
        body:
          'El pistón es un "vaso" de aluminio que sube y baja en el cilindro; sus anillos (segmentos) sellan la compresión y raspan el aceite de las paredes. La biela une el pistón (por el perno) con el cigüeñal. El cigüeñal es un eje con muñones desplazados (codos); gira sobre cojinetes de fricción (metales) lubricados a presión. En un 4 cilindros en línea, los pistones 1 y 4 suben juntos y 2 y 3 bajan, y el orden de encendido típico es 1-3-4-2 para equilibrar las fuerzas. El volante de inercia, al final del cigüeñal, suaviza los impulsos.',
        keyPoints: ['Anillos: sellan y controlan el aceite.', 'Cigüeñal sobre metales lubricados a presión.', 'Orden de encendido típico 1-3-4-2.'],
        check: {
          q: '¿Para qué sirven los anillos del pistón?',
          options: ['Para sellar la compresión y controlar el aceite', 'Para encender la mezcla', 'Para mover las válvulas'],
          answer: 0,
          explain: 'Sin anillos los gases se fugarían al cárter y el motor perdería compresión.',
        },
      },
      {
        title: '5. La respiración: válvulas, árbol de levas y distribución',
        body:
          'Las válvulas abren y cierran los conductos de admisión y escape. Las empuja el árbol de levas: un eje con lóbulos (levas) que gira a la mitad de velocidad del cigüeñal. Una banda o cadena de distribución sincroniza ambos ejes. Si la sincronización se pierde, en muchos motores ("de interferencia") los pistones golpean las válvulas. Por eso al ensamblar se alinean las marcas de tiempo de ambos engranes.',
        keyPoints: ['Árbol de levas a ½ de la velocidad del cigüeñal.', 'Banda/cadena de distribución sincroniza.', 'Marcas de tiempo alineadas = motor sincronizado.'],
      },
      {
        title: '6. Sistemas de apoyo: combustible, encendido, lubricación y enfriamiento',
        body:
          'Combustible: la bomba envía gasolina a los inyectores, que la pulverizan; la computadora (ECU) decide cuánta según sensores de aire, temperatura y oxígeno. Encendido: bobinas elevan 12 V a miles de voltios para la chispa de la bujía. Lubricación: la bomba de aceite crea presión que alimenta cojinetes y árbol de levas; el filtro retiene partículas. Enfriamiento: la bomba de agua circula refrigerante por el bloque y la cabeza hasta el radiador; el termostato lo mantiene cerca de 90 °C.',
        keyPoints: ['Sin aceite a presión, los metales se funden en segundos.', 'El termostato regula la temperatura de operación.', 'La ECU dosifica combustible con datos de sensores.'],
      },
      {
        title: '7. Diseñar un motor: los números',
        body:
          'La cilindrada es el volumen que barren los pistones: V = π/4 × diámetro² × carrera × número de cilindros. Ejemplo: diámetro 79 mm, carrera 81.5 mm, 4 cilindros → ≈ 1.6 litros. La relación de compresión (volumen con el pistón abajo ÷ volumen con el pistón arriba) suele ser 9–12:1 en gasolina y 15–20:1 en diésel; más compresión da más eficiencia pero exige combustible de más octanaje para evitar la detonación. Potencia = par × velocidad angular.',
        keyPoints: ['Cilindrada = π/4·D²·carrera·cilindros.', 'Relación de compresión típica 10:1 en gasolina.', 'Potencia (W) = par (N·m) × rpm × 2π/60.'],
        check: {
          q: 'Si un motor entrega 150 N·m a 4000 rpm, ¿qué potencia aproximada produce?',
          options: ['≈ 6 kW', '≈ 63 kW', '≈ 600 kW'],
          answer: 1,
          explain: '150 × 4000 × 2π / 60 ≈ 62 800 W ≈ 63 kW (≈ 84 hp).',
        },
      },
      {
        title: '8. Fabricar las piezas: fundición, forja y mecanizado',
        body:
          'El bloque y la cabeza se funden: se vierte hierro o aluminio fundido en moldes de arena con "corazones" que forman los conductos internos. Después se mecanizan con máquinas CNC: se mandrilan los cilindros al diámetro exacto, se bruñen (rayado cruzado que retiene aceite), se planean las caras y se roscan los barrenos. El cigüeñal y las bielas suelen forjarse (metal golpeado en caliente, más resistente) y luego se rectifican y balancean. Las tolerancias son de centésimas de milímetro.',
        keyPoints: ['Fundición para formas complejas (bloque, cabeza).', 'Forja para piezas muy cargadas (cigüeñal, bielas).', 'Mecanizado y bruñido para precisión y lubricación.'],
      },
      {
        title: '9. Ensamblar un motor paso a paso',
        body:
          '1) Limpieza absoluta: una partícula puede rayar un cojinete. 2) Medir holguras con micrómetro, calibrador de interiores y plastigage. 3) Instalar el cigüeñal con sus metales lubricados y apretar las tapas de bancada al par especificado, del centro hacia fuera. 4) Colocar los anillos en los pistones con las puntas desfasadas, unir pistón y biela, e insertarlos con un compresor de anillos. 5) Apretar las tapas de biela. 6) Instalar la junta y la cabeza; apretar sus tornillos en secuencia en espiral desde el centro y en varias etapas (a menudo par + ángulo). 7) Instalar árbol de levas y distribución alineando las marcas de tiempo; girar a mano dos vueltas para comprobar que nada choca. 8) Bomba de aceite, cárter, bomba de agua, múltiples, bujías y accesorios. 9) Cebar el sistema de aceite antes del primer arranque.',
        keyPoints: ['Limpieza, medición y lubricación de montaje.', 'Pares y secuencias del fabricante.', 'Marcas de tiempo alineadas y giro a mano antes de arrancar.'],
        check: {
          q: '¿Por qué se gira el motor a mano dos vueltas antes de arrancarlo?',
          options: ['Para calentar el aceite', 'Para comprobar que pistones y válvulas no chocan', 'Para cargar la batería'],
          answer: 1,
          explain: 'Si la distribución quedó mal, el choque a mano no causa daño; arrancando, sí.',
        },
      },
      {
        title: '10. Probar y asentar',
        body:
          'Se prueba la compresión de cada cilindro (valores parejos indican buen sellado), la presión de aceite y las fugas. Durante el rodaje inicial (asentamiento) los anillos terminan de adaptarse a las paredes del cilindro: se evitan cargas extremas y se cambia el aceite pronto. En fábrica, los motores se prueban en bancos dinamométricos que miden par y potencia.',
        keyPoints: ['Prueba de compresión y de presión de aceite.', 'Asentamiento de anillos.', 'Dinamómetro para medir par y potencia.'],
      },
      {
        title: '11. Seguridad y realidad',
        body:
          'Reconstruir un motor real requiere herramientas de precisión, manuales de servicio específicos y supervisión al principio. Usa guantes, lentes y manejo seguro de piezas pesadas (un bloque de hierro puede pesar más de 40 kg: usa grúa de taller). Los solventes y el aceite usado son residuos peligrosos: llévalos a un centro de acopio.',
        keyPoints: ['Manual de servicio del motor específico.', 'Grúa para piezas pesadas.', 'Residuos peligrosos a centros de acopio.'],
      },
    ],
  },
  {
    id: 'curso_electricidad',
    title: 'Electricidad básica: voltaje, corriente y resistencia',
    level: 'básico',
    summary: 'Los conceptos que necesitas antes de tocar cualquier circuito: qué es la electricidad, la ley de Ohm, circuitos en serie y paralelo, y seguridad.',
    keywords: ['electricidad', 'voltaje', 'corriente', 'ohm', 'circuito', 'electrónica'],
    related: ['ley_ohm', 'led', 'resistencia'],
    chapters: [
      {
        title: '1. Qué es la corriente',
        body: 'La corriente eléctrica es el movimiento de cargas (electrones) por un conductor. Se mide en amperes (A). El voltaje (V) es la "presión" que las empuja; la resistencia (Ω) es lo que se opone al paso.',
        keyPoints: ['Corriente = flujo (A).', 'Voltaje = empuje (V).', 'Resistencia = oposición (Ω).'],
      },
      {
        title: '2. Ley de Ohm y potencia',
        body: 'V = I × R. La potencia que se convierte en calor o luz es P = V × I. Una resistencia de 470 Ω con 7 V encima deja pasar ≈ 15 mA y disipa ≈ 0.1 W.',
        keyPoints: ['V = I·R', 'P = V·I = I²·R'],
        check: { q: 'Con 9 V y 450 Ω, ¿qué corriente circula?', options: ['20 mA', '2 A', '0.5 mA'], answer: 0, explain: '9 / 450 = 0.02 A = 20 mA.' },
      },
      {
        title: '3. Serie y paralelo',
        body: 'En serie, la misma corriente pasa por todos los componentes y los voltajes se reparten. En paralelo, todos tienen el mismo voltaje y las corrientes se suman. Las casas usan paralelo: cada aparato recibe 127 V.',
        keyPoints: ['Serie: misma corriente.', 'Paralelo: mismo voltaje.'],
      },
      {
        title: '4. Seguridad',
        body: 'Baja tensión (pilas de 1.5–12 V) es adecuada para aprender. La red doméstica (127/220 V) puede matar: las reparaciones eléctricas de la casa deben hacerlas electricistas calificados o personas capacitadas, con el interruptor general apagado y verificando ausencia de tensión.',
        keyPoints: ['Aprende con baja tensión.', 'La red doméstica es peligrosa.', 'Verifica ausencia de tensión antes de tocar.'],
      },
    ],
  },
  {
    id: 'curso_cocina_ciencia',
    title: 'Ciencia de la cocina: calor, proteínas y sabor',
    level: 'intermedio',
    summary: 'Por qué el huevo cuaja, por qué se dora la comida y cómo controlar el calor.',
    keywords: ['cocina', 'ciencia', 'calor', 'maillard', 'proteinas', 'huevo'],
    related: ['huevo', 'coccion_residual', 'aceite'],
    chapters: [
      {
        title: '1. Cómo viaja el calor',
        body: 'Conducción (de la sartén al alimento por contacto), convección (aire o líquido caliente que circula, como en el horno o al hervir) y radiación (calor de la flama o la parrilla). La sartén de aluminio conduce rápido; el hierro guarda más calor.',
        keyPoints: ['Conducción, convección, radiación.'],
      },
      {
        title: '2. Proteínas que cuajan',
        body: 'Las proteínas son cadenas plegadas. El calor las despliega (desnaturaliza) y se enlazan entre sí formando una red que atrapa agua: así el huevo pasa de líquido a sólido. Con demasiado calor la red se aprieta y expulsa el agua: el alimento se seca.',
        keyPoints: ['Desnaturalización y coagulación.', 'Exceso de calor = sequedad.'],
      },
      {
        title: '3. Dorado y sabor',
        body: 'Por encima de ~140 °C, azúcares y proteínas reaccionan (reacción de Maillard) creando aromas tostados y color café. Por encima de ~180 °C los azúcares se caramelizan. Más allá aparece el quemado: sabores amargos y compuestos indeseables.',
        keyPoints: ['Maillard ~140 °C.', 'Caramelización ~170–180 °C.'],
      },
    ],
  },
  {
    id: 'curso_aprender_oficios',
    title: 'Cómo aprender cualquier oficio',
    level: 'básico',
    summary: 'Un método para acercarte a cualquier trabajo, desde la plomería hasta la cirugía: entender el problema que resuelve, sus herramientas, sus conceptos, sus riesgos y el camino real para practicar y certificarte.',
    keywords: ['oficio', 'trabajo', 'aprender', 'carrera', 'profesion'],
    chapters: [
      {
        title: '1. ¿Qué problema resuelve?',
        body: 'Todo oficio existe para resolver algo: mover agua (plomería), conservar alimentos (refrigeración), curar (medicina). Entender el problema te dice qué importa y qué es accesorio.',
        keyPoints: ['Empieza por el "para qué".'],
      },
      {
        title: '2. Herramientas y vocabulario',
        body: 'Aprende el nombre y el uso de cada herramienta, y las palabras del oficio. Cuando sabes nombrar algo, puedes buscarlo, preguntarlo y entender manuales.',
        keyPoints: ['Nombre + uso + riesgo de cada herramienta.'],
      },
      {
        title: '3. Conceptos fundamentales',
        body: 'Cada oficio descansa en pocas ideas: presión y flujo en plomería; ley de Ohm en electricidad; calor y tiempo en cocina; par y secuencia en mecánica. Domínalas antes de memorizar procedimientos.',
        keyPoints: ['Pocas ideas explican muchos procedimientos.'],
      },
      {
        title: '4. Práctica segura y progresiva',
        body: 'Guiado → práctica → desafío: primero con instrucciones, luego con menos ayuda, al final resolviendo solo. La simulación sirve para equivocarte sin consecuencias; el mundo real exige práctica supervisada.',
        keyPoints: ['Simulación para errores sin consecuencias.', 'Práctica supervisada para el mundo real.'],
      },
      {
        title: '5. Certificación real',
        body: 'En México, muchas competencias laborales se certifican con estándares del CONOCER, y hay cursos en centros de capacitación para el trabajo (CECATI e institutos estatales). Las profesiones (medicina, ingeniería, derecho) requieren título y cédula profesional. VITA otorga insignias internas de progreso, no certificaciones oficiales.',
        keyPoints: ['CONOCER: estándares de competencia.', 'Profesiones: título y cédula.', 'VITA: solo insignias internas.'],
      },
    ],
  },
];
