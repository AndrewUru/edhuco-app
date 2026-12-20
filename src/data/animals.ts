export type AnimalId = 'jaguar' | 'condor' | 'serpiente';

export interface Animal {
  id: AnimalId;
  name: string;
  quality: string;
  accent: string;
  text: string;
  question: string;
  practice: string;
  glyph: string;
}

const frame = `<circle cx="60" cy="60" r="56" opacity=".45"/><path d="M60 0l2.4 5-2.4 5-2.4-5z" fill="currentColor" stroke="none"/>`;

export const animals: Record<AnimalId, Animal> = {
  jaguar: {
    id: 'jaguar',
    name: 'Jaguar',
    quality: 'Presencia',
    accent: '#d9a85b',
    text: 'El jaguar no corre detrás de todo lo que se mueve. Espera, siente el suelo bajo las patas y actúa cuando llega su momento. Su medicina es estar aquí, entero, con los sentidos despiertos.',
    question: '¿Qué puedo percibir si hago una pausa?',
    practice: 'Durante un minuto, nombra en silencio tres cosas que oyes, dos que ves y una que sientes en el cuerpo.',
    glyph: `${frame}<path d="M37 50l5-19 13 12q5-2 10 0l13-12 5 19q4 17-6 30-8 12-17 13-9-1-17-13-10-13-6-30z"/><path d="M46 61q5-5 10 0-5 3-10 0zM74 61q-5-5-10 0 5 3 10 0z"/><path d="M56 74h8l-4 5zM60 79v5M54 87q6 3 12 0"/><circle cx="48" cy="47" r="2"/><circle cx="72" cy="47" r="2"/><circle cx="60" cy="53" r="1.6"/>`,
  },
  condor: {
    id: 'condor',
    name: 'Cóndor',
    quality: 'Visión',
    accent: '#a9c2cf',
    text: 'El cóndor sube sin esfuerzo sobre las corrientes de aire. Desde arriba, lo que parecía un muro es solo una piedra en el camino. Su medicina es la perspectiva: ver el conjunto antes de decidir.',
    question: '¿Qué cambia si miro esto desde más lejos?',
    practice: 'Escribe lo que te preocupa como si se lo contaras a alguien dentro de diez años.',
    glyph: `${frame}<path d="M60 60q-16-13-46-11 16 6 20 10-12 2-16 8 20-2 32 0zM60 60q16-13 46-11-16 6-20 10 12 2 16 8-20-2-32 0z"/><path d="M54 63q6-7 12 0l-2 18-4 6-4-6z"/><circle cx="60" cy="53" r="4"/><path d="M54 59q6 3 12 0M28 52l9 7M40 52l7 6M92 52l-9 7M80 52l-7 6"/>`,
  },
  serpiente: {
    id: 'serpiente',
    name: 'Serpiente',
    quality: 'Transformación',
    accent: '#9fbf86',
    text: 'La serpiente cambia de piel cuando la antigua ya no le cabe. No lo fuerza ni lo retrasa. Su medicina es soltar lo que ya cumplió su función para dejar sitio a lo nuevo.',
    question: '¿Qué estoy listo para dejar atrás?',
    practice: 'Anota algo que ya no necesitas cargar. Léelo en voz alta y suelta el aire despacio al terminar.',
    glyph: `${frame}<path d="M38 96c-18-14 6-26 20-34s30-20 16-34"/><path d="M46 98c-14-12 8-22 20-30s34-22 22-40"/><path d="M74 28q3-9 10-8 7 2 6 8-3 6-12 6"/><circle cx="84" cy="25" r="1.3" fill="currentColor"/><path d="M90 27l6 3m0 0l2-2m-2 2l1 3"/><path d="M42 88l5 3M50 79l4 4M60 72l3 4M70 64l3 4M80 52l4 3M84 41l4 1"/>`,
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
