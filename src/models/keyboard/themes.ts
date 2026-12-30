export type SoundFormat = 'thock-multi' | 'mechvibes-single' | 'mechvibes-multi';

export interface KeyboardProfile {
  id: string;
  label: string;
  format: SoundFormat;
  basePath: string;
  dotColor: string;
  audioGain: number;
  woodResonance?: boolean;
  case: {
    color: string;
    metalness: number;
    roughness: number;
    wood?: boolean;
    clearcoat?: number;
  };
  weight: {
    color: string;
    metalness: number;
    roughness: number;
  };
  plate: {
    color: string;
    metalness: number;
    roughness: number;
  };
  blocker: {
    color: string;
    metalness: number;
    roughness: number;
  };
  stemColor: string;
  keycaps: {
    alphaBg: string;
    alphaFg: string;
    modBg: string;
    modFg: string;
    accentBg: string;
    accentFg: string;
    spaceBg: string;
  };
  backdrop: {
    center: string;
    edge: string;
  };
}

export const KEYBOARD_PROFILES: KeyboardProfile[] = [
  {
    id: 'reaper',
    label: 'Reaper',
    format: 'mechvibes-single',
    basePath: './sounds/hi75_reaper',
    dotColor: '#7eb6ad',
    audioGain: 1.05,
    case: { color: '#2b3038', metalness: 0.78, roughness: 0.32 },
    weight: { color: '#c8a76d', metalness: 0.94, roughness: 0.22 },
    plate: { color: '#b79b65', metalness: 0.85, roughness: 0.30 },
    blocker: { color: '#cfa96c', metalness: 0.92, roughness: 0.22 },
    stemColor: '#5daea1',
    keycaps: {
      alphaBg: '#ece7dd',
      alphaFg: '#282c33',
      modBg: '#373e47',
      modFg: '#dcd6ca',
      accentBg: '#5e8f88',
      accentFg: '#f4f0e8',
      spaceBg: '#ece7dd',
    },
    backdrop: { center: '#262930', edge: '#111216' },
  },
  {
    id: 'creamy',
    label: 'Creamy',
    format: 'mechvibes-multi',
    basePath: './sounds/aula_f75',
    dotColor: '#e7cfb0',
    audioGain: 1.0,
    case: { color: '#e6dfd3', metalness: 0.14, roughness: 0.34, clearcoat: 0.18 },
    weight: { color: '#d4b37a', metalness: 0.93, roughness: 0.22 },
    plate: { color: '#dfd6c7', metalness: 0.15, roughness: 0.28 },
    blocker: { color: '#d1ae71', metalness: 0.9, roughness: 0.24 },
    stemColor: '#e8d7be',
    keycaps: {
      alphaBg: '#f6f2ea',
      alphaFg: '#3f3830',
      modBg: '#cfc3b2',
      modFg: '#3a332b',
      accentBg: '#b88b61',
      accentFg: '#faf6ef',
      spaceBg: '#f6f2ea',
    },
    backdrop: { center: '#2a2623', edge: '#12100e' },
  },
  {
    id: 'wood',
    label: 'Wood',
    format: 'mechvibes-single',
    basePath: './sounds/wooden',
    dotColor: '#b07b4c',
    audioGain: 1.25,
    woodResonance: true,
    case: { color: '#6b4428', metalness: 0.04, roughness: 0.44, wood: true, clearcoat: 0.22 },
    weight: { color: '#be9859', metalness: 0.9, roughness: 0.26 },
    plate: { color: '#aa8a53', metalness: 0.82, roughness: 0.32 },
    blocker: { color: '#c49d5d', metalness: 0.9, roughness: 0.24 },
    stemColor: '#8d5b36',
    keycaps: {
      alphaBg: '#efe8da',
      alphaFg: '#33261b',
      modBg: '#4c3829',
      modFg: '#e8decb',
      accentBg: '#5e7054',
      accentFg: '#f2ece1',
      spaceBg: '#efe8da',
    },
    backdrop: { center: '#2a221b', edge: '#120f0c' },
  },
  {
    id: 'nk_cream',
    label: 'NK Cream',
    format: 'thock-multi',
    basePath: './sounds/novelkeys_cream',
    dotColor: '#e2a376',
    audioGain: 1.25,
    case: { color: '#b7b3ab', metalness: 0.82, roughness: 0.30 },
    weight: { color: '#c89b72', metalness: 0.92, roughness: 0.23 },
    plate: { color: '#c69e7a', metalness: 0.82, roughness: 0.32 },
    blocker: { color: '#d1a478', metalness: 0.92, roughness: 0.22 },
    stemColor: '#efe2ce',
    keycaps: {
      alphaBg: '#f3ece0',
      alphaFg: '#35312d',
      modBg: '#4e5259',
      modFg: '#ebe4d8',
      accentBg: '#cc865d',
      accentFg: '#faf5ee',
      spaceBg: '#f3ece0',
    },
    backdrop: { center: '#282628', edge: '#111012' },
  },
  {
    id: 'ink_black',
    label: 'Ink Black',
    format: 'thock-multi',
    basePath: './sounds/gateron_ink_black',
    dotColor: '#c95c54',
    audioGain: 1.35,
    case: { color: '#1b1d21', metalness: 0.72, roughness: 0.38 },
    weight: { color: '#c8a363', metalness: 0.95, roughness: 0.20 },
    plate: { color: '#2b2e33', metalness: 0.8, roughness: 0.34 },
    blocker: { color: '#cca462', metalness: 0.94, roughness: 0.20 },
    stemColor: '#25262a',
    keycaps: {
      alphaBg: '#26282e',
      alphaFg: '#d6d2c9',
      modBg: '#1c1e23',
      modFg: '#aba69c',
      accentBg: '#9f4742',
      accentFg: '#f4efea',
      spaceBg: '#26282e',
    },
    backdrop: { center: '#22242a', edge: '#0c0d10' },
  },
  {
    id: 'holy_panda',
    label: 'Holy Panda',
    format: 'thock-multi',
    basePath: './sounds/drop_holy_panda',
    dotColor: '#df8c6f',
    audioGain: 1.3,
    case: { color: '#b9aa97', metalness: 0.56, roughness: 0.38 },
    weight: { color: '#c28d62', metalness: 0.92, roughness: 0.24 },
    plate: { color: '#ba8962', metalness: 0.82, roughness: 0.32 },
    blocker: { color: '#c68f63', metalness: 0.92, roughness: 0.22 },
    stemColor: '#dc8567',
    keycaps: {
      alphaBg: '#f1e9dc',
      alphaFg: '#3a3029',
      modBg: '#4f433b',
      modFg: '#eadfd0',
      accentBg: '#c97458',
      accentFg: '#faf4ec',
      spaceBg: '#f1e9dc',
    },
    backdrop: { center: '#2a2420', edge: '#120f0d' },
  },
  {
    id: 'topre',
    label: 'Topre',
    format: 'thock-multi',
    basePath: './sounds/topre',
    dotColor: '#8f88b8',
    audioGain: 1.25,
    case: { color: '#393b42', metalness: 0.28, roughness: 0.42 },
    weight: { color: '#a5aab3', metalness: 0.88, roughness: 0.28 },
    plate: { color: '#6b6f78', metalness: 0.72, roughness: 0.36 },
    blocker: { color: '#8f88b8', metalness: 0.76, roughness: 0.28 },
    stemColor: '#6d6696',
    keycaps: {
      alphaBg: '#d8d4cd',
      alphaFg: '#2a2c32',
      modBg: '#50535d',
      modFg: '#e6e2da',
      accentBg: '#6b6496',
      accentFg: '#f4f2f8',
      spaceBg: '#d8d4cd',
    },
    backdrop: { center: '#24242c', edge: '#0f0f14' },
  },
];
