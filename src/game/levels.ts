import type { BlockDef, LevelDef } from './types';

function stack(
  prefix: string,
  x: number,
  top: number,
  count: number,
  w: number,
  h: number,
): BlockDef[] {
  const blocks: BlockDef[] = [];
  for (let i = 0; i < count; i += 1) {
    blocks.push({
      id: `${prefix}${i}`,
      kind: 'wood',
      shape: 'rect',
      x,
      y: top + h / 2 + i * h,
      w,
      h,
    });
  }
  return blocks;
}

function row(prefix: string, y: number, xs: number[], w: number, h: number): BlockDef[] {
  return xs.map((x, i) => ({
    id: `${prefix}${i}`,
    kind: 'wood' as const,
    shape: 'rect' as const,
    x,
    y,
    w,
    h,
  }));
}

const INK = 760;

export const LEVELS: LevelDef[] = [
  {
    index: 1,
    name: '新手引导',
    hint: '画一个重块，砸塌这座门框',
    ink: INK,
    guide: { x: 480, y: 172 },
    pins: [],
    blocks: [
      { id: 'footL', kind: 'platform', shape: 'rect', x: 390, y: 609, w: 96, h: 18, static: true },
      { id: 'footR', kind: 'platform', shape: 'rect', x: 570, y: 609, w: 96, h: 18, static: true },
      ...stack('L', 390, 416, 4, 54, 46),
      ...stack('R', 570, 416, 4, 54, 46),
      { id: 'lintel', kind: 'wood', shape: 'rect', x: 480, y: 405, w: 236, h: 22 },
      { id: 'ball', kind: 'target', shape: 'circle', x: 480, y: 374, w: 40, h: 40, radius: 20 },
    ],
  },
  {
    index: 2,
    name: '杠杆撬动',
    hint: '把重物砸在跷跷板左侧，把红球弹飞',
    ink: INK,
    guide: { x: 250, y: 172 },
    pins: [],
    fulcrum: { x: 450, y: 556 },
    seesaw: { id: 'plank', x: 450, y: 520, length: 480, thickness: 16 },
    blocks: [
      { id: 'support', kind: 'wood', shape: 'rect', x: 676, y: 552, w: 40, h: 48 },
      { id: 'ball', kind: 'target', shape: 'circle', x: 620, y: 494, w: 36, h: 36, radius: 18 },
    ],
  },
  {
    index: 3,
    name: '多米诺骨牌',
    hint: '画个重锤，推倒最左边的木板',
    ink: INK,
    guide: { x: 200, y: 172 },
    pins: [],
    blocks: [
      { id: 'floor', kind: 'platform', shape: 'rect', x: 355, y: 592, w: 400, h: 20, static: true },
      ...Array.from({ length: 7 }, (_, i) => ({
        id: `d${i}`,
        kind: 'wood' as const,
        shape: 'rect' as const,
        x: 210 + i * 46,
        y: 520,
        w: 16,
        h: 124,
      })),
      { id: 'pedestal', kind: 'wood', shape: 'rect', x: 530, y: 550, w: 46, h: 64 },
      { id: 'ball', kind: 'target', shape: 'circle', x: 534, y: 501, w: 34, h: 34, radius: 17 },
    ],
  },
  {
    index: 4,
    name: '保护罩',
    hint: '画一条长杠杆，从侧面掀翻屋顶',
    ink: INK,
    guide: { x: 430, y: 172 },
    pins: [],
    blocks: [
      { id: 'footL', kind: 'platform', shape: 'rect', x: 560, y: 608, w: 78, h: 18, static: true },
      { id: 'footR', kind: 'platform', shape: 'rect', x: 760, y: 608, w: 78, h: 18, static: true },
      { id: 'postL', kind: 'wood', shape: 'rect', x: 560, y: 549, w: 34, h: 100 },
      { id: 'postR', kind: 'wood', shape: 'rect', x: 760, y: 549, w: 34, h: 100 },
      { id: 'base', kind: 'wood', shape: 'rect', x: 660, y: 490, w: 240, h: 18 },
      { id: 'ball', kind: 'target', shape: 'circle', x: 660, y: 465, w: 32, h: 32, radius: 16 },
      {
        id: 'roofL',
        kind: 'stone',
        shape: 'rect',
        x: 610,
        y: 400,
        w: 190,
        h: 22,
        angle: Math.atan2(-140, 90),
      },
      {
        id: 'roofR',
        kind: 'stone',
        shape: 'rect',
        x: 710,
        y: 400,
        w: 190,
        h: 22,
        angle: Math.atan2(140, 90),
      },
    ],
  },
  {
    index: 5,
    name: '高塔拆迁',
    hint: '砸偏高塔重心，让两颗红球一起落地',
    ink: INK,
    guide: { x: 640, y: 172 },
    pins: [],
    blocks: [
      { id: 'footL', kind: 'platform', shape: 'rect', x: 442, y: 616, w: 76, h: 16, static: true },
      { id: 'footR', kind: 'platform', shape: 'rect', x: 558, y: 616, w: 76, h: 16, static: true },
      { id: 'baseL', kind: 'wood', shape: 'rect', x: 436, y: 584, w: 44, h: 48 },
      { id: 'baseR', kind: 'wood', shape: 'rect', x: 564, y: 584, w: 44, h: 48 },
      { id: 'shelf', kind: 'wood', shape: 'rect', x: 500, y: 602, w: 64, h: 12 },
      { id: 'ballLow', kind: 'target', shape: 'circle', x: 500, y: 581, w: 30, h: 30, radius: 15 },
      { id: 'bridge', kind: 'wood', shape: 'rect', x: 500, y: 552, w: 168, h: 16 },
      ...row('mid', 533, [456, 500, 544], 42, 22),
      ...row('top', 511, [460, 500, 540], 40, 22),
      { id: 'cap', kind: 'wood', shape: 'rect', x: 500, y: 492, w: 132, h: 16 },
      { id: 'ballHigh', kind: 'target', shape: 'circle', x: 500, y: 468, w: 32, h: 32, radius: 16 },
    ],
  },
];

export function starsFor(inkRatio: number): 1 | 2 | 3 {
  if (inkRatio >= 0.62) return 3;
  if (inkRatio >= 0.32) return 2;
  return 1;
}
