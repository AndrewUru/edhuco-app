export type AnimalId = 'jaguar' | 'condor' | 'serpiente';

export interface Animal {
  id: AnimalId;
  name: string;
  quality: string;
  accent: string;
  text: string;
  question: string;
  practice: string;
  photo: string;
}

export const animals: Record<AnimalId, Animal> = {
  jaguar: {
    id: 'jaguar',
    name: 'Jaguar',
    quality: 'Presencia',
    accent: '#d9a85b',
    text: 'El jaguar no corre detrás de todo lo que se mueve. Espera, siente el suelo bajo las patas y actúa cuando llega su momento. Su medicina es estar aquí, entero, con los sentidos despiertos.',
    question: '¿Qué puedo percibir si hago una pausa?',
    practice: 'Durante un minuto, nombra en silencio tres cosas que oyes, dos que ves y una que sientes en el cuerpo.',
    photo: '/animales/jaguar.webp',
  },
  condor: {
    id: 'condor',
    name: 'Cóndor',
    quality: 'Visión',
    accent: '#a9c2cf',
    text: 'El cóndor sube sin esfuerzo sobre las corrientes de aire. Desde arriba, lo que parecía un muro es solo una piedra en el camino. Su medicina es la perspectiva: ver el conjunto antes de decidir.',
    question: '¿Qué cambia si miro esto desde más lejos?',
    practice: 'Escribe lo que te preocupa como si se lo contaras a alguien dentro de diez años.',
    photo: '/animales/condor.webp',
  },
  serpiente: {
    id: 'serpiente',
    name: 'Serpiente',
    quality: 'Transformación',
    accent: '#9fbf86',
    text: 'La serpiente cambia de piel cuando la antigua ya no le cabe. No lo fuerza ni lo retrasa. Su medicina es soltar lo que ya cumplió su función para dejar sitio a lo nuevo.',
    question: '¿Qué estoy listo para dejar atrás?',
    practice: 'Anota algo que ya no necesitas cargar. Léelo en voz alta y suelta el aire despacio al terminar.',
    photo: '/animales/serpiente.webp',
  },
};

export const animalList = Object.values(animals);

/** Test «Elige tu animal»: cada respuesta suma a un animal. */
export const quiz: { q: string; options: { text: string; animal: AnimalId }[] }[] = [
  {
    q: 'Cuando algo te inquieta, tu primer impulso es…',
    options: [
      { text: 'Parar y observar qué está pasando', animal: 'jaguar' },
      { text: 'Tomar distancia para entenderlo', animal: 'condor' },
      { text: 'Cambiar algo, aunque cueste', animal: 'serpiente' },
    ],
  },
  {
    q: '¿Qué paisaje te llama ahora?',
    options: [
      { text: 'Selva espesa y húmeda', animal: 'jaguar' },
      { text: 'Cumbres y cielo abierto', animal: 'condor' },
      { text: 'Tierra cálida entre piedras', animal: 'serpiente' },
    ],
  },
  {
    q: '¿Qué te está costando más últimamente?',
    options: [
      { text: 'Estar presente sin distraerme', animal: 'jaguar' },
      { text: 'Ver con claridad hacia dónde voy', animal: 'condor' },
      { text: 'Soltar algo que ya terminó', animal: 'serpiente' },
    ],
  },
  {
    q: '¿Qué sonido te acompaña mejor?',
    options: [
      { text: 'Un tambor grave y lento', animal: 'jaguar' },
      { text: 'Una flauta en el aire', animal: 'condor' },
      { text: 'Un cuenco que resuena', animal: 'serpiente' },
    ],
  },
  {
    q: 'Si pudieras pedirle un regalo al bosque…',
    options: [
      { text: 'Calma para habitar el presente', animal: 'jaguar' },
      { text: 'Una mirada más amplia', animal: 'condor' },
      { text: 'Valor para renovarme', animal: 'serpiente' },
    ],
  },
];
