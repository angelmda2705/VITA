/** Personajes con nombre: saludo, especialidad y consejos. */
export interface Persona {
  icon: string;
  role: string;
  greet: string;
  tips: string[];
}

export const PERSONAS: Record<string, Persona> = {
  beto: {
    icon: '🧔🏽',
    role: 'Instructor de mecánica',
    greet:
      '¡Quiubo! Soy Don Beto. Llevo treinta años en talleres del puerto. Aquí aprendes a cambiar una llanta como se debe: primero la seguridad, luego la técnica. El VITA-1 es un auto de práctica: aquí puedes equivocarte sin que nadie salga lastimado.',
    tips: [
      'Los birlos se aflojan con la llanta en el piso; si la levantas antes, la rueda nomás gira.',
      'El gato va en la muesca reforzada del estribo, nunca en la defensa.',
      'Aprieta en estrella: uno, salta uno, el siguiente…',
      'Cuando termines, cada herramienta a su lugar. Un taller ordenado es un taller seguro.',
    ],
  },
  chela: {
    icon: '👩🏽‍🍳',
    role: 'Chef instructora',
    greet:
      '¡Bienvenido a la Cocina Escuela La Jaiba, mijo! Yo soy Doña Chela. Hoy vamos a hacer unos huevos a la mexicana como los de mi mamá en la colonia. Pero antes de prender la estufa: manos limpias.',
    tips: ['Lava la verdura antes de cortarla.', 'Fuego medio: el alto quema por fuera y deja crudo por dentro.', 'Mueve el huevo seguido y retíralo cuando aún se vea jugoso.', 'Si tocaste cascarón, lávate antes de servir.'],
  },
  guia: {
    icon: '🧑🏽‍🦳',
    role: 'Guía de la ciudad',
    greet:
      'Buenas, soy Don Chuy. Esta es una versión estilizada de Tampico y Ciudad Madero: el centro con balcones, la playa, el puerto y la laguna están inspirados en lugares reales, pero las calles y edificios están reinventados para aprender. Los carteles azules te dicen qué es real, qué es aproximado y qué es ficticio.',
    tips: [
      'El Taller VITA está en la Av. del Golfo, frente a la Cocina Escuela.',
      'La playa está al este, siguiendo la avenida; el puerto, al sureste.',
      'Si te pierdes, abre el mapa con M.',
      'Puedes preguntarle al instructor (H) lo que quieras sobre cualquier oficio.',
    ],
  },
  tere: {
    icon: '👩🏽‍🔧',
    role: 'Maestra de mantenimiento del hogar',
    greet: '¡Pásale! Soy Doña Tere. En esta casa aprendes lo que sí puedes reparar tú —como una llave que gotea— y, igual de importante, lo que NO debes tocar: gas y electricidad son para profesionales.',
    tips: ['Antes de desarmar, cierra la llave de paso y abre la llave para liberar presión.', 'Lleva el empaque viejo a la ferretería para comprar la misma medida.', 'La llave de paso se abre despacio para evitar golpes de ariete.', 'Un contacto quemado se apaga desde el tablero y se llama a un electricista.'],
  },
  lalo: {
    icon: '🧑🏽‍💼',
    role: 'Encargado del Súper del Golfo',
    greet: '¡Buenas! Soy Lalo. Aquí practicas a comprar con cabeza: lista en mano, presupuesto claro y fijándote en el precio por pieza, no solo en el precio grande.',
    tips: ['Lee la lista antes de agarrar cosas.', 'Precio unitario = precio ÷ cantidad.', 'Lo magullado sale barato pero se desperdicia.', 'Revisa el total del carrito antes de pasar a caja.'],
  },
  ruben: {
    icon: '👨🏻‍🏭',
    role: 'Ingeniero de calidad',
    greet: 'Bienvenido a la Fábrica VITA. Soy el Ing. Rubén. Aquí no basta con encontrar defectos: hay que contarlos, entender por qué pasan y cambiar el proceso para que no vuelvan.',
    tips: ['Sin lentes, tapones y cofia no se opera la línea.', 'Fíjate en tres cosas: nivel, tapa y etiqueta.', 'Pareto: ataca primero lo que más se repite.', 'Después de mejorar, vuelve a medir.'],
  },
  ana: {
    icon: '👩🏻‍⚕️',
    role: 'Paramédica instructora',
    greet: 'Hola, soy Ana, paramédica. Vamos a practicar RCP con un maniquí y un DEA de entrenamiento. Recuerda: esto no sustituye un curso acreditado, pero sí te prepara para no quedarte paralizado.',
    tips: ['Primero tu seguridad: revisa la escena.', 'Si no responde y no respira normal, llama al 911 y pide un DEA.', 'Fuerte y rápido: 100 a 120 por minuto, 5 a 6 cm.', 'Durante el análisis y la descarga, nadie toca a la persona.'],
  },
  neto: {
    icon: '🧑🏿‍🔬',
    role: 'Técnico en electrónica',
    greet: '¡Qué onda! Soy Neto. Hoy vas a prender un LED… sin quemarlo. Primero calculas con la ley de Ohm, luego mides y al final compruebas que los números coincidan.',
    tips: ['Pata larga del LED = positivo.', 'R = (V batería − V LED) ÷ I. Redondea hacia arriba.', 'Conecta la batería al final y con el interruptor abierto.', 'La corriente se mide en serie.'],
  },
  marisol: {
    icon: '👩🏾‍💼',
    role: 'Asesora de negocios',
    greet: 'Mucho gusto, soy Marisol. Te voy a enseñar a cotizar un servicio como un negocio serio: conocer tus costos, poner un precio justo, negociar sin regalar tu trabajo y dejar todo por escrito.',
    tips: ['Escucha antes de vender.', 'Costo = materiales + mano de obra + insumos.', 'Concede valor (garantía, plazo), no tu margen.', 'Utilidad = ingreso − costo. Regístrala siempre.'],
  },
};
