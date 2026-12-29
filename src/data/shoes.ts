export type Cut = 'bota' | 'alta' | 'baja';
export type Pattern = 'liso' | 'rayas' | 'dientes' | 'bloques' | 'rombos' | 'malla';

export interface ShoePalette {
  main: string;
  accent: string;
  sole: string;
  lace: string;
  plate: string;
  headline: string;
  sun: string;
  room: string;
}

export interface Shoe {
  id: string;
  name: string;
  bird: string;
  cut: Cut;
  pattern: Pattern;
  price: number; // COP
  headline: [string, string];
  line: string;
  photo: string;
  cutPhoto: string;
  palette: ShoePalette;
  birdFact?: string;
  birdColor?: string;
}

export const BRAND = {
  name: 'SUPERSHOES',
  tagline: 'Elige un zapato y te acompaña.',
  currency: 'COP',
  sizes: [36, 37, 38, 39, 40, 41],
  origin: 'Hecho para caminar, no para posar.',
} as const;

export const formatCOP = (value: number): string =>
  '$' + Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const SCREENS = [
  { id: 'elige', label: 'Elige', height: 1 },
  { id: 'mira', label: 'Mira', height: 2.6 },
  { id: 'fila', label: 'Fila', height: 1 },
  { id: 'camina', label: 'Camina', height: 2.4 },
  { id: 'bola', label: 'Bola', height: 1 },
  { id: 'retratos', label: 'Retratos', height: 1 },
  { id: 'historias', label: 'Historias', height: 2.6 },
  { id: 'nido', label: 'Nido', height: 1 },
] as const;

export type ScreenId = (typeof SCREENS)[number]['id'];

export const SHOES: Shoe[] = ([
  {
    id: 'cardenal',
    name: 'Cardenal',
    bird: 'Cardenal rojo',
    cut: 'bota',
    pattern: 'bloques',
    price: 289000,
    headline: ['Rojo', 'se afirma.'],
    line: 'Cuero rojo, cuello acolchado, suela limpia.',
    palette: {
      main: '#d92b2b', accent: '#22201e', sole: '#efe9d9', lace: '#2d2a28',
      plate: '#e45a55', headline: '#ff3b6b', sun: '#ff2d87', room: '#1d0a12',
    },
    birdFact: 'No migra: se queda todo el año y canta desde el mismo arbusto.',
    birdColor: '#ff3b6b',
  },
  {
    id: 'tucan',
    name: 'Tucán',
    bird: 'Tucán toco',
    cut: 'alta',
    pattern: 'bloques',
    price: 329000,
    headline: ['Amarillo', 'sin permiso.'],
    line: 'Amarillo pico, cuello naranja. Se ve desde la otra cuadra.',
    palette: {
      main: '#f2b705', accent: '#181716', sole: '#f6f1e4', lace: '#1d1b19',
      plate: '#f7c948', headline: '#f4c400', sun: '#ff7a00', room: '#211505',
    },
    birdFact: 'Su pico mide un tercio del cuerpo y es hueco: casi no pesa.',
    birdColor: '#ffb703',
  },
  {
    id: 'guacamaya',
    name: 'Guacamaya',
    bird: 'Guacamaya bandera',
    cut: 'baja',
    pattern: 'dientes',
    price: 349000,
    headline: ['Rayas', 'muerden.'],
    line: 'Naranja y azul en zigzag. Para quien no se esconde.',
    palette: {
      main: '#f26419', accent: '#1d4ed8', sole: '#20201e', lace: '#f6f1e4',
      plate: '#f38a4c', headline: '#f26419', sun: '#3b82f6', room: '#160d08',
    },
    birdFact: 'Puede vivir más de 50 años y reconoce a cada persona por la cara.',
    birdColor: '#f26419',
  },
  {
    id: 'condor',
    name: 'Cóndor',
    bird: 'Cóndor andino',
    cut: 'bota',
    pattern: 'liso',
    price: 379000,
    headline: ['Negro', 'no cede.'],
    line: 'Cuero negro, suela de goma, listo para el páramo.',
    palette: {
      main: '#232323', accent: '#c9a25e', sole: '#c9a25e', lace: '#111111',
      plate: '#3a3a3a', headline: '#262626', sun: '#d4a359', room: '#0e0e0e',
    },
    birdFact: 'Puede planear horas sin aletear, aprovechando los vientos de la montaña.',
    birdColor: '#444444',
  },
  {
    id: 'flamenco',
    name: 'Flamenco',
    bird: 'Flamenco caribeño',
    cut: 'baja',
    pattern: 'malla',
    price: 219000,
    headline: ['Rosado', 'ligero.'],
    line: 'Lona rosada. Se seca antes que tú.',
    palette: {
      main: '#f4a0a0', accent: '#fff9f4', sole: '#fff8f2', lace: '#fff8f2',
      plate: '#f8b8b8', headline: '#ef6f8e', sun: '#ef4444', room: '#200c10',
    },
    birdFact: 'Se alimenta cabeza abajo: filtra el lodo con el pico al revés.',
    birdColor: '#f48fb1',
  },
  {
    id: 'toche',
    name: 'Toche',
    bird: 'Toche andino',
    cut: 'baja',
    pattern: 'liso',
    price: 239000,
    headline: ['Tierra', 'al paso.'],
    line: 'Café arcilla, costura vista. De los Andes al asfalto.',
    palette: {
      main: '#a4885e', accent: '#9e4b35', sole: '#b96a4b', lace: '#a23e2a',
      plate: '#c4a67a', headline: '#9e4b35', sun: '#e07a5f', room: '#1c120c',
    },
  },
  {
    id: 'colibri',
    name: 'Colibrí',
    bird: 'Colibrí',
    cut: 'baja',
    pattern: 'rayas',
    price: 259000,
    headline: ['Verde', 'se escapa.'],
    line: 'Verde esmeralda con amarillo eléctrico. No lo alcanzas.',
    palette: {
      main: '#22b573', accent: '#d4ff3f', sole: '#d4ff3f', lace: '#163d2c',
      plate: '#6ee7b7', headline: '#22b573', sun: '#a3e635', room: '#08170f',
    },
  },
  {
    id: 'mirla',
    name: 'Mirla',
    bird: 'Mirla negra',
    cut: 'alta',
    pattern: 'liso',
    price: 269000,
    headline: ['Todo', 'negro.'],
    line: 'Negra de arriba abajo, salvo la suela. Como la de Bogotá.',
    palette: {
      main: '#1c1c1e', accent: '#52525b', sole: '#e7e5e4', lace: '#18181b',
      plate: '#4b4b52', headline: '#242428', sun: '#8b5cf6', room: '#100b1a',
    },
    birdFact: 'Canta antes del amanecer y es de las primeras voces de la ciudad.',
    birdColor: '#52525b',
  },
  {
    id: 'garza',
    name: 'Garza',
    bird: 'Garza blanca',
    cut: 'baja',
    pattern: 'bloques',
    price: 229000,
    headline: ['Blanco', 'y largo.'],
    line: 'Lona blanca, perfil limpio. Camina sin hacer ruido.',
    palette: {
      main: '#e8eef2', accent: '#7dd3fc', sole: '#ffffff', lace: '#94a3b8',
      plate: '#bae6fd', headline: '#38bdf8', sun: '#0ea5e9', room: '#081722',
    },
  },
  {
    id: 'loro',
    name: 'Loro',
    bird: 'Loro orejiamarillo',
    cut: 'alta',
    pattern: 'bloques',
    price: 309000,
    headline: ['Verde', 'habla alto.'],
    line: 'Verde selva con una franja roja. Nadie lo ignora.',
    palette: {
      main: '#2f9e44', accent: '#e03131', sole: '#f4f0e4', lace: '#f4f0e4',
      plate: '#69db7c', headline: '#2f9e44', sun: '#f59f00', room: '#0b1a0e',
    },
  },
  {
    id: 'aguila',
    name: 'Águila',
    bird: 'Águila',
    cut: 'bota',
    pattern: 'rombos',
    price: 359000,
    headline: ['Café', 'de filoso.'],
    line: 'Cuero tabaco, cuello alto, mirada de arriba.',
    palette: {
      main: '#8b5a2b', accent: '#f0e2c8', sole: '#d9c4a3', lace: '#3b2412',
      plate: '#b08968', headline: '#8b5a2b', sun: '#fb923c', room: '#1a1008',
    },
  },
  {
    id: 'tangara',
    name: 'Tángara',
    bird: 'Tángara',
    cut: 'baja',
    pattern: 'rombos',
    price: 279000,
    headline: ['Azul', 'y alegre.'],
    line: 'Azul y violeta. Un poco de fiesta en el empeine.',
    palette: {
      main: '#3b82f6', accent: '#c084fc', sole: '#f5f3ff', lace: '#ede9fe',
      plate: '#93c5fd', headline: '#6366f1', sun: '#a855f7', room: '#0d0b20',
    },
  },
  {
    id: 'bienteveo',
    name: 'Bienteveo',
    bird: 'Bienteveo grande',
    cut: 'baja',
    pattern: 'rayas',
    price: 199000,
    headline: ['Amarillo', 'sin prisa.'],
    line: 'Amarillo mostaza, gris humo. El más fácil de todos.',
    palette: {
      main: '#eab308', accent: '#52525b', sole: '#e4e4e7', lace: '#27272a',
      plate: '#fde047', headline: '#ca8a04', sun: '#facc15', room: '#1c1806',
    },
  },
] as Omit<Shoe, 'photo' | 'cutPhoto'>[]).map((s) => ({
  ...s,
  photo: `/images/shoes/${s.id}.webp`,
  cutPhoto: `/images/shoes/${s.id}-cut.webp`,
}));

export interface Story {
  title: string;
  body: string;
  color: string;
  photo: string;
  caption: string;
}

const STORY_FILES = ['mojados', 'cordones', 'talon', 'congelador', 'suela', 'cepillo'];

export const STORIES: Story[] = ([
  {
    title: 'Los mojados quieren periódico',
    body: 'No los pongas al sol ni pegados al horno: el calor deforma el cuero. Rellénalos con periódico arrugado, cámbialo a los 30 minutos y déjalos secar a la sombra, con la lengua abierta.',
    color: '#d92b2b',
    photo: 'rain',
    caption: 'Día de lluvia, Bogotá',
  },
  {
    title: 'Por qué se desatan los cordones',
    body: 'No es que el nudo esté flojo: está mal armado. Haz el primer nudo normal, dale una vuelta extra en lazo antes de apretar y la fricción aguanta el paso completo.',
    color: '#f26419',
    photo: 'wood',
    caption: 'El nudo que sí aguanta',
  },
  {
    title: 'Una cucharilla en el talón',
    body: 'Si el talón te roza los primeros días, una capa finísima de vaselina en el borde o un calcetín más grueso ablanda el cuero sin maltratarlo.',
    color: '#2f9e44',
    photo: 'trail',
    caption: 'Camino de tierra',
  },
  {
    title: 'La noche del congelador',
    body: 'Para el olor, saca las plantillas y mételas en una bolsa cerrada al congelador toda la noche. El frío baja la actividad de las bacterias; al día siguiente, al aire libre.',
    color: '#3b82f6',
    photo: 'blue',
    caption: 'Fresco, sin químicos',
  },
  {
    title: 'Seca la suela antes de guardar',
    body: 'Guardar zapatos húmedos en el zapatero los arruina por dentro. Media hora de aire con las suelas hacia arriba basta antes de cerrar la tapa.',
    color: '#8b5a2b',
    photo: 'sand',
    caption: 'Al sol, pero sin calor',
  },
  {
    title: 'Un cepillo de dientes para la costura',
    body: 'Agua tibia, jabón neutro y un cepillo suave levantan el barro de las costuras mejor que cualquier paño. Nunca frotes cuero en seco.',
    color: '#c084fc',
    photo: 'stone',
    caption: 'Después del paseo',
  },
]).map((s, i) => ({ ...s, photo: `/images/stories/${STORY_FILES[i]}.webp` }));

export const PORTRAIT_IDS = ['flamenco', 'guacamaya', 'tucan', 'condor', 'cardenal'];

export const birdPhoto = (id: string): string => `/images/birds/${id}.webp`;
export const partPhoto = (key: string): string => `/images/parts/${key}.webp`;
export const partCutPhoto = (key: string): string => `/images/parts/${key}-cut.webp`;

export const LAYERS = [
  { key: 'upper', name: 'Corte', desc: 'Lo que se ve. Cosido para aguantar el trato.' },
  { key: 'sock', name: 'Forro', desc: 'Lo suave. Todo lo que tu pie toca.' },
  { key: 'footbed', name: 'Plantilla', desc: 'Recibe cada paso: talón, empeine, dedos.' },
  { key: 'springs', name: 'Amortiguación', desc: 'Se comprime al caer, empuja al salir.' },
  { key: 'sole', name: 'Suela', desc: 'Agarre de caucho. Se queda para que tú sigas.' },
] as const;
