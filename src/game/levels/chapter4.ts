import type { LevelDef } from '../types';
import { ball, compactMass, jade, platform, polyline, rect } from './helpers';

export const CHAPTER_4: LevelDef[] = [
  // Level 16: 惊雷初响 — 引入爆竹火药桶（TNT）连锁爆破
  {
    index: 16,
    chapter: 4,
    name: '惊雷初响',
    subtitle: '爆竹连环',
    hint: '砸中中央爆竹桶触发连锁引爆，一举炸碎两侧石堡里的红球',
    focusPoint: { x: 270, y: 185 },
    solutionStroke: compactMass(270, 185, 18, 16),
    ink: 440,
    starThresholds: { three: 0.62, two: 0.34 },
    blocks: [
      platform('floor', 270, 816, 420, 20),
      rect('tntCenter', 'tnt', 270, 782, 42, 48),
      rect('tntLeft', 'tnt', 174, 782, 40, 46),
      rect('tntRight', 'tnt', 366, 782, 40, 46),
      rect('wallL', 'stone', 216, 766, 20, 80),
      rect('wallR', 'stone', 324, 766, 20, 80),
      rect('capL', 'stone', 148, 716, 152, 20),
      rect('capR', 'stone', 392, 716, 152, 20),
      ball('ballL', 112, 788, 18),
      ball('ballR', 428, 788, 18),
    ],
  },

  // Level 17: 冰道滑石 — 引入冰面滑道 + 禁碎青玉（保护左侧青玉，推石滑向右侧红球）
  {
    index: 17,
    chapter: 4,
    name: '冰道滑石',
    subtitle: '冰道护玉',
    hint: '击碎冰坡上的琉璃小挡块，让青石沿冰道滑下撞飞红球，切勿伤到左侧青玉！',
    focusPoint: { x: 266, y: 185 },
    solutionStroke: polyline(
      [
        { x: 266, y: 135 },
        { x: 266, y: 225 },
      ],
      6,
    ),
    ink: 440,
    starThresholds: { three: 0.64, two: 0.36 },
    blocks: [
      platform('jadeStand', 86, 735, 92, 18),
      jade('jade1', 86, 709, 17),
      // Steeper ice ramp so heavy stone puck slides briskly all the way into the target
      rect('iceRamp', 'ice', 326, 712, 290, 20, { static: true, angle: 0.22 }),
      rect('slider', 'stone', 222, 658, 44, 34, { friction: 0.004, angle: 0.22 }),
      rect('glassStop', 'glass', 266, 672, 14, 38, { static: false, angle: 0.22 }),
      platform('canopy', 435, 520, 175, 22),
      ball('ball', 420, 704, 18),
    ],
  },

  // Level 18: 隔山打牛 — 顶部窄口限制，落墨击碎琉璃挡块放重石沿冰坡滑入石室引爆双爆竹
  {
    index: 18,
    chapter: 4,
    name: '隔山打牛',
    subtitle: '窄口引爆',
    hint: '石盖只留左侧窄口，落墨砸向斜置小竹垫，把冰坡上的重石推入石室引爆爆竹',
    focusPoint: { x: 118, y: 185 },
    solutionStroke: compactMass(118, 185, 18, 16),
    ink: 460,
    starThresholds: { three: 0.58, two: 0.3 },
    blocks: [
      // Upper ceiling with slot on left (x: 68..210)
      platform('ceilL', 34, 420, 68, 22),
      platform('ceilR', 376, 420, 328, 22),
      // Bumper inside slot deflecting drop rightward into a stone slider on ice chute
      rect('slotBumper', 'bumper', 118, 608, 102, 18, { static: true, angle: 0.66 }),
      // Sloped ice chute guiding heavy stone straight into lower TNT vault
      rect('iceChute', 'ice', 274, 646, 220, 20, { static: true, angle: 0.25 }),
      rect('iceStone', 'stone', 248, 610, 42, 36, { friction: 0.004, angle: 0.25 }),
      // Lower vault floor holding 2 targets + TNT
      platform('vaultFloor', 402, 766, 210, 20),
      platform('vaultWall', 498, 684, 20, 150),
      rect('tntVault', 'tnt', 376, 732, 42, 46),
      ball('ball1', 436, 738, 17),
      ball('ball2', 462, 704, 17),
    ],
  },

  // Level 19: 护玉拆楼 — 左右双球塔 + 中央独立青玉石墩，精准左右夹击保玉清球
  {
    index: 19,
    chapter: 4,
    name: '护玉拆楼',
    subtitle: '精准微操',
    hint: '画一座“门字桥架”跨过中央青玉，用双腿同时砸穿左右两侧琉璃台',
    focusPoint: { x: 270, y: 195 },
    solutionStroke: polyline(
      [
        { x: 120, y: 275 },
        { x: 120, y: 175 },
        { x: 420, y: 175 },
        { x: 420, y: 275 },
      ],
      6,
    ),
    ink: 680,
    starThresholds: { three: 0.24, two: 0.1 },
    blocks: [
      platform('jadeBase', 270, 770, 104, 20),
      jade('jadeCenter', 270, 743, 17),
      platform('jadeRoof', 270, 686, 104, 18),
      // Left glass tower with ballL
      platform('pL1', 64, 770, 48, 16),
      platform('pL2', 176, 770, 48, 16),
      rect('gL', 'glass', 120, 753, 100, 16),
      ball('ballL', 120, 727, 17),
      // Right glass tower with ballR
      platform('pR1', 364, 770, 48, 16),
      platform('pR2', 476, 770, 48, 16),
      rect('gR', 'glass', 420, 753, 100, 16),
      ball('ballR', 420, 727, 17),
    ],
  },

  // Level 20: 一笔惊鸿 — 终极压轴关：断绳坠石 + 琉璃 + 爆竹连锁 + 3红球 + 1青玉
  {
    index: 20,
    chapter: 4,
    name: '一笔惊鸿',
    subtitle: '终极总阁',
    hint: '一笔斩断右侧悬石麻绳，连锁击碎琉璃并引爆双爆竹，保住左上青玉清掉三球！',
    focusPoint: { x: 356, y: 190 },
    solutionStroke: polyline(
      [
        { x: 332, y: 145 },
        { x: 382, y: 222 },
      ],
      6,
    ),
    ink: 460,
    starThresholds: { three: 0.62, two: 0.32 },
    ropes: [
      {
        id: 'finalRope',
        anchorX: 356,
        anchorY: 332,
        bodyId: 'megaStone',
        bodyOffset: { x: 0, y: -24 },
        breakable: true,
      },
    ],
    blocks: [
      platform('jadeShrine', 88, 536, 98, 18),
      platform('jadeWall', 142, 495, 16, 96),
      jade('finalJade', 88, 510, 17),

      rect('megaStone', 'stone', 356, 482, 78, 46, { density: 0.006 }),

      platform('midL', 278, 616, 46, 16),
      platform('midR', 434, 616, 46, 16),
      rect('midGlass', 'glass', 356, 600, 128, 16),
      ball('ball1', 356, 574, 17),

      platform('hallFloor', 310, 818, 356, 20),
      rect('tntR', 'tnt', 356, 784, 44, 48),
      rect('tntMid', 'tnt', 256, 784, 42, 46),
      rect('tntL', 'tnt', 162, 784, 40, 46),
      rect('glassWallMid', 'glass', 306, 764, 16, 86),
      ball('ball2', 428, 790, 17),
      ball('ball3', 208, 790, 17),
    ],
  },
];
