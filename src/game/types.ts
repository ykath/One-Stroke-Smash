export type Vec = { x: number; y: number };

export type ChapterId = 1 | 2 | 3 | 4;

export type BlockKind =
  | 'wood'
  | 'stone'
  | 'glass'
  | 'ice'
  | 'bumper'
  | 'tnt'
  | 'target'
  | 'jade'
  | 'platform';

export type BodyKind = BlockKind | 'ink' | 'wall';

export type BlockDef = {
  id: string;
  kind: BlockKind;
  shape: 'rect' | 'circle' | 'polygon';
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  radius?: number;
  sides?: number;
  static?: boolean;
  restitution?: number;
  friction?: number;
  density?: number;
};

export type PinDef = {
  bodyId: string;
  x: number;
  y: number;
  offsetX?: number;
  offsetY?: number;
  stiffness?: number;
};

export type SeesawDef = {
  id: string;
  x: number;
  y: number;
  length: number;
  thickness: number;
  lipSide?: 'left' | 'right' | 'both' | 'none';
  angle?: number;
};

export type SpinnerDef = {
  id: string;
  x: number;
  y: number;
  armLength: number;
  thickness: number;
  blades?: 2 | 4;
  angle?: number;
};

export type PendulumDef = {
  id: string;
  anchorX: number;
  anchorY: number;
  length: number;
  bobRadius: number;
  initialAngle: number; // radians from straight down (negative = left, positive = right)
  bobKind?: 'stone' | 'wood';
};

export type RopeDef = {
  id: string;
  anchorX: number;
  anchorY: number;
  bodyId: string;
  bodyOffset?: Vec;
  length?: number;
  breakable?: boolean;
};

export type StarThresholds = {
  three: number;
  two: number;
};

export type LevelDef = {
  index: number;
  chapter: ChapterId;
  name: string;
  subtitle: string;
  hint: string;
  focusPoint: Vec;
  solutionStroke: Vec[];
  ink: number;
  starThresholds: StarThresholds;
  blocks: BlockDef[];
  pins?: PinDef[];
  seesaws?: SeesawDef[];
  spinners?: SpinnerDef[];
  pendulums?: PendulumDef[];
  ropes?: RopeDef[];
};

export type ChapterMeta = {
  id: ChapterId;
  title: string;
  english: string;
  description: string;
  accent: string;
  paperBg: string;
  paperTint: string;
  deskBg: string;
  sealChar: string;
  unlockStars: number;
};

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  w?: number;
  h?: number;
  color: string;
  rot: number;
  vr: number;
  shape: 'rect' | 'shard' | 'circle' | 'ring';
  gravity?: number;
};

export type ImpactFlash = {
  x: number;
  y: number;
  life: number;
  max: number;
  radius: number;
  color: string;
};

export type FloatingStamp = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
};

export type FailReason = 'still' | 'jade_broken';

export type HintTier = 0 | 1 | 2 | 3;

export const WORLD = {
  width: 540,
  height: 960,
} as const;

export const DRAW = {
  x: 20,
  y: 16,
  w: 500,
  h: 274,
} as const;

export const FIXED_DT = 1000 / 60;
export const STROKE = 14;
export const INK_DENSITY = 0.0072;

export const PALETTE = {
  desk: '#E6DDD1',
  paper: '#F7F1E8',
  ink: '#212D33',
  inkMid: '#31424A',
  inkEdge: '#151C20',
  wood: '#C8A786',
  woodDark: '#9D7B5A',
  woodLight: '#E7D5C1',
  stone: '#8B989B',
  stoneDark: '#637174',
  stoneLight: '#C4CECF',
  glass: 'rgba(154, 204, 206, 0.56)',
  glassEdge: '#5E989D',
  glassHighlight: 'rgba(244, 253, 253, 0.82)',
  ice: 'rgba(186, 224, 240, 0.78)',
  iceEdge: '#7EB2CC',
  iceHighlight: 'rgba(246, 252, 255, 0.88)',
  bumper: '#5E8B7E',
  bumperDark: '#3E655A',
  bumperLight: '#9AC5B7',
  tnt: '#B83A2F',
  tntDark: '#7D2018',
  tntBand: '#E8C478',
  target: '#C84238',
  targetDark: '#8B261F',
  targetLight: '#F3B4A8',
  jade: '#2E8B6E',
  jadeDark: '#1A5A46',
  jadeLight: '#99E0C6',
  brass: '#C59A4B',
  brassDark: '#876428',
  rope: '#A9845B',
  ropeDark: '#6E5032',
  platform: '#D7CCC0',
  platformEdge: '#B2A394',
  dash: '#C0B09D',
  hint: 'rgba(74, 63, 52, 0.68)',
} as const;

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 1,
    title: '启墨工坊',
    english: 'CHAPTER I · INK WORKSHOP',
    description: '重力倾覆、杠杆撬动与骨牌连锁，初试一笔千钧。',
    accent: '#C84238',
    paperBg: '#F7F1E8',
    paperTint: 'rgba(198, 168, 136, 0.06)',
    deskBg: '#E6DDD1',
    sealChar: '启',
    unlockStars: 0,
  },
  {
    id: 2,
    title: '琉璃机巧',
    english: 'CHAPTER II · CELADON CRAFT',
    description: '脆性琉璃一击穿心，弹力竹垫折线飞渡。',
    accent: '#4F8A8B',
    paperBg: '#F2F5F2',
    paperTint: 'rgba(94, 152, 157, 0.065)',
    deskBg: '#DDE4E0',
    sealChar: '巧',
    unlockStars: 6,
  },
  {
    id: 3,
    title: '悬钟古阁',
    english: 'CHAPTER III · BELL PAVILION',
    description: '黄铜钟摆、旋转风车与可断麻绳，借势连环破阵。',
    accent: '#B58338',
    paperBg: '#F7EFE2',
    paperTint: 'rgba(197, 154, 75, 0.065)',
    deskBg: '#E4D8C4',
    sealChar: '机',
    unlockStars: 16,
  },
  {
    id: 4,
    title: '匠心试炼',
    english: 'CHAPTER IV · MASTER TRIAL',
    description: '爆竹惊雷、冰道滑石与护玉微操，成就一笔惊鸿。',
    accent: '#2E8B6E',
    paperBg: '#F1EFEA',
    paperTint: 'rgba(46, 139, 110, 0.06)',
    deskBg: '#DCDAD3',
    sealChar: '匠',
    unlockStars: 26,
  },
];

export function chapterOf(id: ChapterId): ChapterMeta {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}
