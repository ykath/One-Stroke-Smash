export type Vec = { x: number; y: number };

export type BlockKind = 'wood' | 'stone' | 'target' | 'platform';

export type BlockDef = {
  id: string;
  kind: BlockKind;
  shape: 'rect' | 'circle';
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  radius?: number;
  static?: boolean;
};

export type PinDef = {
  bodyId: string;
  x: number;
  y: number;
};

export type SeesawDef = {
  id: string;
  x: number;
  y: number;
  length: number;
  thickness: number;
};

export type LevelDef = {
  index: number;
  name: string;
  hint: string;
  ink: number;
  blocks: BlockDef[];
  pins: PinDef[];
  seesaw?: SeesawDef;
  fulcrum?: Vec;
  guide?: Vec;
};

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
};

export type ImpactFlash = {
  x: number;
  y: number;
  life: number;
  max: number;
};

export const WORLD = {
  width: 960,
  height: 640,
};

export const DRAW = {
  x: 22,
  y: 14,
  w: 916,
  h: WORLD.height * 0.35 - 26,
};

export const STROKE = 16;
export const INK_DENSITY = 0.0065;

export const PALETTE = {
  desk: '#E7DFD4',
  paper: '#F6F0E7',
  ink: '#243036',
  inkEdge: '#1A1F22',
  wood: '#C6A88A',
  woodDark: '#A88868',
  woodLight: '#E4D2BE',
  stone: '#8F9C9E',
  stoneDark: '#6E7C7E',
  stoneLight: '#C5CECF',
  target: '#C6453C',
  targetLight: '#F0B2A8',
  platform: '#D9CFC3',
  dash: '#C4B5A3',
  hint: 'rgba(90, 78, 66, 0.62)',
};
