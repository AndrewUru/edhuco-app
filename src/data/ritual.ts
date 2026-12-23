import type { Layer } from '../lib/audio';
import type { Mood } from '../lib/forest';

export interface Phase {
  id: string;
  title: string;
  seconds: number;
  layers: Layer[];
  drumBpm?: number;
  breath?: boolean;
  accent: string;
  /** motion: velocidad de las luciérnagas · pulse: cuánto late la escena con el sonido */
  mood: Mood;
  /** Densidad de la niebla sobre la escena, 0..1 */
  mist: number;
  /** Índice de la línea con la que el animal del viaje emerge en el círculo */
  animalAt?: number;
  lines: string[];
}

/** Guion del ritual sonoro (unos 8 minutos). Cambia textos y duraciones aquí. */
export const phases: Phase[] = [
  {
    id: 'llegar',
    title: 'Llegar',
    seconds: 60,
    layers: ['drone'],
    breath: true,
    accent: '#d6b56d',
    mood: { motion: 0.6, pulse: 1 },
    mist: 0.15,
    lines: [
      'Busca una postura cómoda. Si quieres, cierra los ojos.',
      'Sigue el círculo: inhala en cuatro, exhala en seis.',
      'Con cada exhalación, el cuerpo pesa un poco más.',
    ],
  },
  {
    id: 'enraizar',
    title: 'Enraizar',
    seconds: 60,
    layers: ['drone', 'bowl'],
    accent: '#c9a46a',
    mood: { motion: 0.4, pulse: 1.3 },
    mist: 0.2,
    lines: [
      'Siente el contacto de tu cuerpo con el suelo.',
      'Imagina raíces que bajan desde ti hacia la tierra.',
      'Escucha cómo se apaga cada sonido del cuenco.',
    ],
  },
  {
    id: 'tambor',
    title: 'El tambor',
    seconds: 90,
    layers: ['drone', 'drum'],
    drumBpm: 120,
    accent: '#d9a85b',
    mood: { motion: 1, pulse: 2.4 },
    mist: 0.25,
    lines: [
      'El tambor marca el pulso de la tierra.',
      'No hace falta hacer nada. Deja que el ritmo te lleve.',
      'Delante de ti se abre un sendero en el bosque.',
    ],
  },
  {
    id: 'viaje',
    title: 'El viaje',
    seconds: 150,
    layers: ['drone', 'drum', 'flute'],
    drumBpm: 200,
    accent: '#9fbf86',
    mood: { motion: 1.9, pulse: 2 },
    mist: 0.65,
    animalAt: 2,
    lines: [
      'Camina por el sendero sin prisa.',
      'Observa lo que aparece: luces, formas, sonidos.',
      'Un animal se acerca. No lo elijas: deja que llegue.',
      '¿Cómo se mueve? ¿Qué te muestra?',
      'Quédate un momento a su lado.',
    ],
  },
  {
    id: 'regreso',
    title: 'Regreso',
    seconds: 60,
    layers: ['drone', 'drum', 'bowl'],
    drumBpm: 66,
    accent: '#a9c2cf',
    mood: { motion: 0.7, pulse: 1.4 },
    mist: 0.25,
    lines: [
      'Da las gracias a lo que has encontrado.',
      'El tambor se vuelve lento. Vuelve por el mismo sendero.',
      'Siente de nuevo el peso de tu cuerpo.',
    ],
  },
  {
    id: 'cierre',
    title: 'Cierre',
    seconds: 40,
    layers: ['bowl'],
    accent: '#d6b56d',
    mood: { motion: 0.4, pulse: 1 },
    mist: 0.08,
    lines: [
      'Mueve despacio las manos y los pies.',
      'Cuando quieras, abre los ojos.',
      'Antes de seguir, piensa en una palabra que quieras recordar.',
    ],
  },
];

export const totalSeconds = phases.reduce((s, p) => s + p.seconds, 0);
