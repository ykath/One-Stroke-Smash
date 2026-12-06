import type { LevelDef } from '../types';
import { ball, compactCircle, compactMass, platform, rect, stack } from './helpers';

export const CHAPTER_1: LevelDef[] = [
  // Level 1: 落墨破门 — 双柱门框 + 顶部红球，经典入门
  {
    index: 1,
    chapter: 1,
    name: '落墨破门',
    subtitle: '重力倾覆',
    hint: '在红球上方画一团重墨，直接砸塌木门框',
    focusPoint: { x: 270, y: 190 },
    solutionStroke: compactMass(270, 195, 22, 16),
    ink: 460,
    starThresholds: { three: 0.6, two: 0.3 },
    blocks: [
      platform('footL', 190, 820, 96, 18),
      platform('footR', 350, 820, 96, 18),
      ...stack('L', 'wood', 190, 811, 4, 44, 46),
      ...stack('R', 'wood', 350, 811, 4, 44, 46),
      rect('lintel', 'wood', 270, 616, 224, 22),
      ball('ball', 270, 587, 18),
    ],
  },

  // Level 2: 巧借千斤 — 跷跷板杠杆撬飞红球
  {
    index: 2,
    chapter: 1,
    name: '巧借千斤',
    subtitle: '杠杆撬动',
    hint: '将重墨砸在跷跷板左侧，借杠杆之力把右侧红球弹飞',
    focusPoint: { x: 138, y: 165 },
    solutionStroke: compactMass(138, 165, 26, 20),
    ink: 480,
    starThresholds: { three: 0.54, two: 0.26 },
    seesaws: [{ id: 'plank', x: 270, y: 740, length: 340, thickness: 16, lipSide: 'none' }],
    blocks: [
      platform('baseStop', 402, 774, 62, 16),
      rect('support', 'wood', 402, 757, 26, 18),
      ball('ball', 392, 714, 18),
    ],
  },

  // Level 3: 骨牌连环 — 阶梯多米诺推落红球
  {
    index: 3,
    chapter: 1,
    name: '骨牌连环',
    subtitle: '连锁传递',
    hint: '在左侧斜坡上方落墨滑下，撞倒第一块骨牌引发连锁清掉红球',
    focusPoint: { x: 64, y: 180 },
    solutionStroke: compactMass(64, 180, 24, 18),
    ink: 460,
    starThresholds: { three: 0.58, two: 0.28 },
    blocks: [
      rect('starterRamp', 'ice', 72, 466, 118, 16, { static: true, angle: 0.62, friction: 0.005 }),
      platform('floor', 274, 650, 326, 20),
      ...Array.from({ length: 6 }, (_, i) =>
        rect(`d${i}`, 'wood', 148 + i * 38, 640 - 66, 12, 132, { friction: 0.2, restitution: 0.28 }),
      ),
      rect('pedestal', 'wood', 386, 640 - 36, 30, 72),
      ball('ball', 396, 640 - 72 - 17, 17),
    ],
  },

  // Level 4: 掀瓦破檐 — 石质保护罩下的石台左侧伸出悬臂，砸下左端连屋带球一并撬翻
  {
    index: 4,
    chapter: 1,
    name: '掀瓦破檐',
    subtitle: '侧面撬动',
    hint: '石屋顶正砸不碎，将重墨砸在左侧伸出的石台外沿，撬翻整座石屋',
    focusPoint: { x: 172, y: 170 },
    solutionStroke: compactMass(172, 170, 26, 20),
    ink: 480,
    starThresholds: { three: 0.52, two: 0.24 },
    blocks: [
      platform('footL', 278, 822, 42, 18),
      platform('footR', 386, 822, 42, 18),
      rect('postL', 'wood', 278, 763, 20, 100),
      rect('postR', 'wood', 386, 763, 20, 100),
      // Sturdy stone cantilever base protruding left to x=116
      rect('base', 'stone', 276, 704, 320, 18, { density: 0.0014 }),
      ball('ball', 348, 679, 16),
      rect('roofWallL', 'stone', 284, 650, 16, 86, { density: 0.0015 }),
      rect('roofWallR', 'stone', 412, 650, 16, 86, { density: 0.0015 }),
      rect('roofTop', 'stone', 348, 597, 152, 18, { density: 0.0015 }),
    ],
  },

  // Level 5: 三层危楼 — 章末考核，三层高塔上下两颗红球
  {
    index: 5,
    chapter: 1,
    name: '三层危楼',
    subtitle: '重心拆解',
    hint: '在塔顶偏右高处画一个实心圆球或重块，砸偏重心让三层木塔倾覆清掉两球',
    focusPoint: { x: 298, y: 120 },
    solutionStroke: compactCircle(298, 120, 28),
    ink: 500,
    starThresholds: { three: 0.54, two: 0.26 },
    blocks: [
      platform('footL', 206, 846, 46, 16),
      platform('footR', 334, 846, 46, 16),
      rect('baseL', 'wood', 210, 804, 22, 68),
      rect('baseR', 'wood', 330, 804, 22, 68),
      rect('bridge1', 'wood', 270, 761, 162, 16),
      ball('ballLow', 270, 737, 16),
      rect('midL', 'wood', 220, 719, 20, 66),
      rect('midR', 'wood', 320, 719, 20, 66),
      rect('bridge2', 'wood', 270, 677, 146, 16),
      rect('topL', 'wood', 230, 643, 18, 52),
      rect('topR', 'wood', 310, 643, 18, 52),
      rect('cap', 'wood', 270, 609, 126, 16),
      ball('ballHigh', 270, 585, 16),
    ],
  },
];
