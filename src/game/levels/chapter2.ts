import type { LevelDef } from '../types';
import { ball, compactMass, platform, polyline, rect, stack } from './helpers';

export const CHAPTER_2: LevelDef[] = [
  // Level 6: 破镜穿心 — 引入琉璃（玻璃）脆性击穿
  {
    index: 6,
    chapter: 2,
    name: '破镜穿心',
    subtitle: '琉璃击穿',
    hint: '青色琉璃一击即碎，画竖直重坠正中贯穿两层玻璃',
    focusPoint: { x: 270, y: 180 },
    solutionStroke: polyline(
      [
        { x: 270, y: 115 },
        { x: 270, y: 235 },
      ],
      6,
    ),
    ink: 420,
    starThresholds: { three: 0.62, two: 0.34 },
    blocks: [
      platform('ledgeL1', 150, 560, 110, 18),
      platform('ledgeR1', 390, 560, 110, 18),
      rect('glassTop', 'glass', 270, 542, 172, 18),
      platform('ledgeL2', 150, 720, 110, 18),
      platform('ledgeR2', 390, 720, 110, 18),
      rect('glassBot', 'glass', 270, 702, 172, 18),
      ball('ball', 270, 675, 18),
    ],
  },

  // Level 7: 竹簧飞渡 — 引入弹力竹垫，绕过顶部石檐
  {
    index: 7,
    chapter: 2,
    name: '竹簧飞渡',
    subtitle: '弹射绕障',
    hint: '红球躲在石檐下，画圆实墨块砸向斜置竹垫弹射入内撞碎红球',
    focusPoint: { x: 132, y: 175 },
    solutionStroke: compactMass(132, 175, 20, 16),
    ink: 440,
    starThresholds: { three: 0.58, two: 0.3 },
    blocks: [
      platform('roof', 385, 515, 270, 24),
      platform('backWall', 506, 625, 22, 210),
      platform('alcoveFloor', 405, 718, 186, 18),
      rect('bumper1', 'bumper', 135, 738, 136, 20, { static: true, angle: 0.56 }),
      rect('guard', 'glass', 388, 666, 16, 84),
      ball('ball', 452, 691, 18),
    ],
  },

  // Level 8: 一箭双雕 — 双琉璃亭 + 中央分流石楔
  {
    index: 8,
    chapter: 2,
    name: '一箭双雕',
    subtitle: '分流双杀',
    hint: '画一根宽横梁横跨两侧，一落同时击穿左右两座琉璃亭',
    focusPoint: { x: 270, y: 205 },
    solutionStroke: polyline(
      [
        { x: 118, y: 205 },
        { x: 422, y: 205 },
      ],
      8,
    ),
    ink: 520,
    starThresholds: { three: 0.38, two: 0.16 },
    blocks: [
      platform('pL1', 72, 740, 56, 16),
      platform('pL2', 194, 740, 56, 16),
      rect('gL', 'glass', 133, 722, 114, 18),
      ball('ballL', 133, 695, 17),
      platform('pR1', 346, 740, 56, 16),
      platform('pR2', 468, 740, 56, 16),
      rect('gR', 'glass', 407, 722, 114, 18),
      ball('ballR', 407, 695, 17),
      platform('centerCap', 270, 790, 54, 18),
    ],
  },

  // Level 9: 连环弹道 — 双弹力竹垫折线反射清障
  {
    index: 9,
    chapter: 2,
    name: '连环弹道',
    subtitle: '二次折射',
    hint: '砸中左上斜竹垫弹向右侧高竹垫，经两次折射冲入底层玻璃室',
    focusPoint: { x: 114, y: 170 },
    solutionStroke: compactMass(114, 170, 18, 16),
    ink: 440,
    starThresholds: { three: 0.6, two: 0.32 },
    blocks: [
      platform('shieldMid', 132, 622, 116, 22),
      rect('b1', 'bumper', 114, 540, 132, 20, { static: true, angle: 0.62 }),
      rect('b2', 'bumper', 462, 378, 176, 22, { static: true, angle: 0.96 }),
      platform('cL', 66, 825, 64, 18),
      platform('cR', 266, 825, 64, 18),
      rect('cGlass', 'glass', 166, 808, 158, 16),
      ball('ball', 166, 782, 18),
    ],
  },

  // Level 10: 琉璃宝塔 — 章末考核，石框内嵌琉璃承重 + 3 颗红球
  {
    index: 10,
    chapter: 2,
    name: '琉璃宝塔',
    subtitle: '脆构崩塌',
    hint: '击穿顶层琉璃承重横梁，引发石块塌方贯通整座三球宝塔',
    focusPoint: { x: 270, y: 175 },
    solutionStroke: polyline(
      [
        { x: 245, y: 140 },
        { x: 295, y: 140 },
        { x: 270, y: 225 },
      ],
      6,
    ),
    ink: 480,
    starThresholds: { three: 0.56, two: 0.28 },
    blocks: [
      platform('baseL', 132, 856, 86, 18),
      platform('baseR', 408, 856, 86, 18),
      rect('gLow', 'glass', 270, 838, 210, 18),
      ball('ballLow', 270, 811, 17),
      ...stack('colL', 'wood', 152, 847, 2, 34, 62),
      ...stack('colR', 'wood', 388, 847, 2, 34, 62),
      rect('gMid', 'glass', 270, 714, 240, 18),
      ball('ballMidL', 208, 687, 16),
      ball('ballMidR', 332, 687, 16),
      rect('gPillarL', 'glass', 216, 650, 22, 110),
      rect('gPillarR', 'glass', 324, 650, 22, 110),
      rect('stoneCap', 'stone', 270, 583, 152, 24),
    ],
  },
];
