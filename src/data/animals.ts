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
    quality: 'Voluntad',
    accent: '#d9a85b',
    text: 'El paso del jaguar entre las ramas simboliza una intención que encuentra su camino sin ruido.',
    question: '¿Qué quiero sostener aunque nadie me lo pida?',
    practice: 'Elige una acción concreta y reserva diez minutos para iniciarla hoy.',
    photo: '/animales/jaguar.webp',
  },
  condor: {
    id: 'condor',
    name: 'Cóndor',
    quality: 'Aceptación',
    accent: '#a9c2cf',
    text: 'El cóndor lee la corriente que hay y desde ella encuentra altura. Su vuelo simboliza la aceptación de lo presente.',
    question: '¿Qué puedo elegir una vez admitidos los hechos?',
    practice: 'Divide una hoja entre lo que ya ocurrió y lo que aún puedes decidir.',
    photo: '/animales/condor.webp',
  },
  serpiente: {
    id: 'serpiente',
    name: 'Serpiente',
    quality: 'Astucia',
    accent: '#9fbf86',
    text: 'El sendero sinuoso y la piel que se renueva recuerdan que cambiar de estrategia puede conservar la intención.',
    question: '¿Dónde podría avanzar de otra manera?',
    practice: 'Escribe un objetivo y dos caminos diferentes para acercarte a él.',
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
