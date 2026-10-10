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
};
