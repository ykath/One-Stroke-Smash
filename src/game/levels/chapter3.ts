import type { LevelDef } from '../types';
import { ball, compactMass, platform, polyline, rect } from './helpers';

export const CHAPTER_3: LevelDef[] = [
  // Level 11: 撞钟撼柱 — 黄铜钟摆，砸中左斜上方推动重锤荡向右侧木塔
  {
    index: 11,
    chapter: 3,
    name: '撞钟撼柱',
    subtitle: '钟摆冲量',
    hint: '画重墨落到钟摆左缘将其向右撞荡，借摆锤巨力撞翻右侧木塔',
    focusPoint: { x: 186, y: 185 },
    solutionStroke: polyline(
      [
        { x: 160, y: 155 },
        { x: 208, y: 230 },
        { x: 164, y: 230 },
      ],
      6,
    ),
    ink: 460,
    starThresholds: { three: 0.56, two: 0.28 },
    pendulums: [
      {
        id: 'bell',
        anchorX: 224,
        anchorY: 465,
        length: 215,
        bobRadius: 28,
        initialAngle: 0,
        bobKind: 'stone',
      },
    ],
    blocks: [
      // Overhead stone shield covering the right tower so player uses the pendulum
      platform('roofShield', 392, 470, 236, 22),
      platform('towerFloor', 380, 770, 154, 18),
      rect('p1', 'wood', 322, 725, 20, 72),
      rect('p2', 'wood', 428, 725, 20, 72),
      rect('beam', 'wood', 375, 680, 134, 18),
      ball('ball', 375, 653, 18),
    ],
  },

  // Level 12: 十字风车 — 旋转十字风车扫落下方两颗红球
  {
    index: 12,
    chapter: 3,
    name: '十字风车',
    subtitle: '旋转扫荡',
    hint: '砸中风车右侧叶片驱动其顺时针高速旋转，叶片将左右两球一并扫落',
    focusPoint: { x: 386, y: 165 },
    solutionStroke: compactMass(386, 165, 24, 18),
    ink: 460,
    starThresholds: { three: 0.56, two: 0.28 },
    spinners: [{ id: 'mill', x: 270, y: 602, armLength: 274, thickness: 18, blades: 4 }],
    blocks: [
      platform('ledgeL', 194, 754, 48, 16),
      platform('ledgeR', 418, 724, 52, 16),
      rect('shelfR', 'glass', 384, 708, 72, 14, { static: true }),
      ball('ballL', 198, 726, 20),
      ball('ballR', 372, 681, 20),
    ],
  },

  // Level 13: 断绳坠石 — 斩断麻绳，释放上方悬吊巨石砸毁石堡内红球
  {
    index: 13,
    chapter: 3,
    name: '断绳坠石',
    subtitle: '截断势能',
    hint: '画一柄竖直/斜向墨刃划断麻绳，让悬吊巨石坠落砸穿石堡',
    focusPoint: { x: 270, y: 195 },
    solutionStroke: polyline(
      [
        { x: 245, y: 145 },
        { x: 295, y: 225 },
      ],
      6,
    ),
    ink: 420,
    starThresholds: { three: 0.62, two: 0.34 },
    ropes: [
      {
        id: 'rope1',
        anchorX: 270,
        anchorY: 340,
        bodyId: 'anvil',
        bodyOffset: { x: 0, y: -26 },
        breakable: true,
      },
    ],
    blocks: [
      rect('anvil', 'stone', 270, 505, 92, 52, { density: 0.006 }),
      platform('fL', 175, 835, 82, 18),
      platform('fR', 365, 835, 82, 18),
      rect('wallL', 'wood', 184, 784, 26, 84),
      rect('wallR', 'wood', 356, 784, 26, 84),
      rect('gRoof', 'glass', 270, 733, 198, 18),
      rect('gFloor', 'glass', 270, 818, 140, 16),
      ball('ball', 270, 792, 18),
    ],
  },

  // Level 14: 暗门机关 — 铰链活板门 + 琉璃卡榫
  {
    index: 14,
    chapter: 3,
    name: '暗门机关',
    subtitle: '铰链翻板',
    hint: '活板门右端被琉璃柱顶住，一击打碎琉璃卡榫让暗门开启',
    focusPoint: { x: 378, y: 185 },
    solutionStroke: polyline(
      [
        { x: 378, y: 120 },
        { x: 378, y: 235 },
      ],
      6,
    ),
    ink: 440,
    starThresholds: { three: 0.62, two: 0.34 },
    pins: [{ bodyId: 'trapdoor', x: 155, y: 690, offsetX: -120, offsetY: 0, stiffness: 0.96 }],
    blocks: [
      platform('topGuard', 210, 520, 240, 22),
      rect('trapdoor', 'wood', 275, 690, 240, 18),
      platform('propBase', 378, 790, 76, 18),
      rect('glassLatch', 'glass', 378, 740, 22, 82),
      ball('ball1', 215, 663, 18),
      ball('ball2', 290, 663, 18),
    ],
  },

  // Level 15: 古阁连环 — 章末考核，断绳坠石 → 触发跷跷板 → 击碎双球琉璃阁
  {
    index: 15,
    chapter: 3,
    name: '古阁连环',
    subtitle: '机关连锁',
    hint: '斩断左侧悬石麻绳，巨石砸下跷跷板，顺势清掉左右两颗红球',
    focusPoint: { x: 155, y: 195 },
    solutionStroke: polyline(
      [
        { x: 132, y: 145 },
        { x: 182, y: 225 },
      ],
      6,
    ),
    ink: 440,
    starThresholds: { three: 0.6, two: 0.3 },
    ropes: [
      {
        id: 'ropeChain',
        anchorX: 155,
        anchorY: 335,
        bodyId: 'dropStone',
        bodyOffset: { x: 0, y: -24 },
        breakable: true,
      },
    ],
    seesaws: [{ id: 'bigLever', x: 268, y: 745, length: 280, thickness: 18, lipSide: 'right' }],
    blocks: [
      platform('rightShield', 392, 490, 250, 22),
      rect('dropStone', 'stone', 155, 485, 76, 48, { density: 0.0055 }),
      platform('gSupL', 80, 620, 48, 16),
      platform('gSupR', 230, 620, 48, 16),
      rect('glassMid', 'glass', 155, 603, 126, 16),
      ball('ballLeft', 155, 577, 17),
      platform('leverStop', 395, 786, 56, 16),
      rect('leverProp', 'wood', 395, 766, 26, 24),
      ball('ballRight', 368, 718, 17),
    ],
  },
];
