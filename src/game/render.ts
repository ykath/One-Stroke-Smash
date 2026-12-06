import Matter from 'matter-js';
import { computeStrokeCoG, metaOf, type BodyMeta, type PhysicsSim } from './physics';
import { fitStrokeShape } from './shapeFit';
import {
  DRAW,
  PALETTE,
  STROKE,
  WORLD,
  chapterOf,
  type FloatingStamp,
  type HintTier,
  type ImpactFlash,
  type Particle,
  type Vec,
} from './types';

export type Layout = {
  scale: number;
  offsetX: number;
  offsetY: number;
};

export function layoutOf(cssW: number, cssH: number): Layout {
  const padX = cssW > 640 ? 20 : 0;
  const padY = cssW > 640 ? 16 : 0;
  const availW = Math.max(1, cssW - padX * 2);
  const availH = Math.max(1, cssH - padY * 2);
  const scale = Math.min(availW / WORLD.width, availH / WORLD.height);
  const paperW = WORLD.width * scale;
  const paperH = WORLD.height * scale;
  return {
    scale,
    offsetX: (cssW - paperW) / 2,
    offsetY: (cssH - paperH) / 2,
  };
}

let cachedPaperPattern: CanvasPattern | null = null;
let paperPatternBuilt = false;

function getPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (paperPatternBuilt) return cachedPaperPattern;
  paperPatternBuilt = true;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  // Subtle rice-paper fibers & warm grain
  for (let i = 0; i < 240; i += 1) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.1234) % 1;
    const px = Math.abs(x) * 96;
    const py = Math.abs(y) * 96;
    tctx.fillStyle = i % 2 === 0 ? 'rgba(130, 108, 86, 0.032)' : 'rgba(255, 255, 255, 0.045)';
    tctx.fillRect(px, py, 1.5, 1.5);
  }
  tctx.strokeStyle = 'rgba(155, 134, 110, 0.038)';
  tctx.lineWidth = 0.75;
  for (let i = 0; i < 12; i += 1) {
    const x = (i * 29) % 96;
    const y = (i * 41) % 96;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + 8 + (i % 5), y + 2 - (i % 3));
    tctx.stroke();
  }
  cachedPaperPattern = ctx.createPattern(tile, 'repeat');
  return cachedPaperPattern;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function paintCrack(ctx: CanvasRenderingContext2D, w: number, h: number, light: boolean) {
  ctx.save();
  ctx.strokeStyle = light ? 'rgba(255, 255, 255, 0.78)' : 'rgba(54, 38, 26, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-w * 0.24, -h * 0.35);
  ctx.lineTo(-w * 0.04, -h * 0.05);
  ctx.lineTo(w * 0.14, h * 0.08);
  ctx.lineTo(w * 0.26, h * 0.34);
  ctx.moveTo(-w * 0.04, -h * 0.05);
  ctx.lineTo(-w * 0.22, h * 0.22);
  ctx.stroke();
  ctx.restore();
}

function paintPart(ctx: CanvasRenderingContext2D, part: Matter.Body, time: number) {
  const meta: BodyMeta | undefined = metaOf(part);
  if (!meta) return;

  ctx.save();
  ctx.translate(part.position.x, part.position.y);
  ctx.rotate(part.angle);

  // Circle shapes: target, jade, stone pendulum bob, etc.
  if (meta.shape === 'circle') {
    const r = meta.w / 2;
    // Drop shadow
    ctx.beginPath();
    ctx.arc(2.5, 4, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(55, 42, 30, 0.13)';
    ctx.fill();

    if (meta.kind === 'target') {
      const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.38, r * 0.16, 0, 0, r);
      grad.addColorStop(0, PALETTE.targetLight);
      grad.addColorStop(0.52, PALETTE.target);
      grad.addColorStop(1, PALETTE.targetDark);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle gold inner lacquer ring
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(246, 214, 152, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Specular gleam
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.3, r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fill();
    } else if (meta.kind === 'jade') {
      // Protective luminous aura pulse
      const pulse = 0.5 + 0.5 * Math.sin(time / 420);
      ctx.beginPath();
      ctx.arc(0, 0, r + 3.5 + pulse * 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(46, 139, 110, ${0.22 + pulse * 0.22})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.15, 0, 0, r);
      grad.addColorStop(0, PALETTE.jadeLight);
      grad.addColorStop(0.55, PALETTE.jade);
      grad.addColorStop(1, PALETTE.jadeDark);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#E6FBF3';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Bi-disc (玉璧) carved inner hole motif
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(232, 252, 245, 0.72)';
      ctx.fill();
      ctx.strokeStyle = PALETTE.jadeDark;
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (meta.kind === 'stone') {
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r);
      grad.addColorStop(0, PALETTE.stoneLight);
      grad.addColorStop(0.6, PALETTE.stone);
      grad.addColorStop(1, PALETTE.stoneDark);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = PALETTE.stoneDark;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Brass band for pendulum weight feel
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(197, 154, 75, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (meta.kind === 'ink') {
      // Solid fitted sumi-ink orb with spin-visible highlight
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.36, r * 0.14, 0, 0, r);
      grad.addColorStop(0, '#495D68');
      grad.addColorStop(0.55, PALETTE.ink);
      grad.addColorStop(1, '#12181B');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = PALETTE.inkEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Subtle inner gold-ash ring + rotation marker dot so rolling feels alive
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(218, 228, 232, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.28, Math.max(2.5, r * 0.16), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(235, 244, 248, 0.35)';
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.wood;
      ctx.fill();
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Polygon shapes (fitted ink triangles / polygons & stage wedges)
  if (meta.shape === 'polygon') {
    const verts = part.vertices;
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    verts.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x + 2.5, v.y + 4);
      else ctx.lineTo(v.x + 2.5, v.y + 4);
    });
    ctx.closePath();
    ctx.fillStyle = meta.kind === 'ink' ? 'rgba(20, 28, 34, 0.16)' : 'rgba(60, 45, 32, 0.1)';
    ctx.fill();

    ctx.beginPath();
    verts.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    if (meta.kind === 'ink') {
      const grad = ctx.createLinearGradient(
        part.bounds.min.x,
        part.bounds.min.y,
        part.bounds.max.x,
        part.bounds.max.y,
      );
      grad.addColorStop(0, '#364852');
      grad.addColorStop(0.55, PALETTE.ink);
      grad.addColorStop(1, '#161F24');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = PALETTE.inkEdge;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Subtle inner ink sheen
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(210, 228, 236, 0.22)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = meta.kind === 'ice' ? PALETTE.ice : meta.kind === 'stone' ? PALETTE.stone : PALETTE.wood;
      ctx.fill();
      ctx.strokeStyle =
        meta.kind === 'ice' ? PALETTE.iceEdge : meta.kind === 'stone' ? PALETTE.stoneDark : PALETTE.woodDark;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Rectangular blocks
  const { w, h } = meta;
  const radius = meta.kind === 'platform' ? 4 : meta.kind === 'bumper' ? Math.min(10, h / 2) : Math.min(6, w / 4, h / 4);

  // Soft shadow
  if (meta.kind !== 'glass') {
    ctx.save();
    ctx.translate(2.5, 4);
    roundRect(ctx, -w / 2, -h / 2, w, h, radius);
    ctx.fillStyle = meta.kind === 'ink' ? 'rgba(26, 36, 42, 0.15)' : 'rgba(65, 48, 34, 0.11)';
    ctx.fill();
    ctx.restore();
  }

  roundRect(ctx, -w / 2, -h / 2, w, h, radius);

  if (meta.kind === 'wood') {
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, PALETTE.woodLight);
    g.addColorStop(0.45, PALETTE.wood);
    g.addColorStop(1, '#B38D6B');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.stroke();

    if (w > 24 && h > 9) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(115, 76, 46, 0.26)';
      ctx.lineWidth = 1;
      const lines = h > w ? 3 : 2;
      for (let i = 0; i < lines; i += 1) {
        const t = (i + 1) / (lines + 1) - 0.5;
        if (w >= h) {
          ctx.moveTo(-w * 0.36, t * h);
          ctx.lineTo(w * 0.36, t * h);
        } else {
          ctx.moveTo(t * w, -h * 0.36);
          ctx.lineTo(t * w, h * 0.36);
        }
      }
      ctx.stroke();
    }
    if (meta.damaged) paintCrack(ctx, w, h, false);
  } else if (meta.kind === 'stone') {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, PALETTE.stoneLight);
    g.addColorStop(0.5, PALETTE.stone);
    g.addColorStop(1, '#798789');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = PALETTE.stoneDark;
    ctx.stroke();

    // Mineral speckles
    const seed = part.id || 1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (let i = 0; i < 4; i += 1) {
      const n = Math.abs(Math.sin(seed * 12.9898 + i * 78.233));
      const m = Math.abs(Math.sin(seed * 4.1414 + i * 19.19));
      ctx.fillRect(-w / 2 + n * w * 0.8 + 2, -h / 2 + m * h * 0.7 + 2, 2.2, 2.2);
    }
  } else if (meta.kind === 'glass') {
    ctx.fillStyle = PALETTE.glass;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = PALETTE.glassEdge;
    ctx.stroke();

    // Diagonal celadon gloss stripes
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.glassHighlight;
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, -h / 2);
    ctx.lineTo(-w * 0.16, -h / 2);
    ctx.lineTo(-w * 0.36, h / 2);
    ctx.lineTo(-w * 0.52, h / 2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w * 0.08, -h / 2);
    ctx.lineTo(w * 0.17, -h / 2);
    ctx.lineTo(-w * 0.03, h / 2);
    ctx.lineTo(-w * 0.12, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (meta.damaged) paintCrack(ctx, w, h, true);
  } else if (meta.kind === 'ice') {
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, PALETTE.iceHighlight);
    g.addColorStop(0.5, PALETTE.ice);
    g.addColorStop(1, 'rgba(146, 198, 224, 0.82)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = PALETTE.iceEdge;
    ctx.stroke();

    // Top frost sheen line
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.25);
    ctx.lineTo(w * 0.42, -h * 0.25);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (meta.kind === 'bumper') {
    const flash = Math.min(1, (meta.bumperFlash ?? 0) / 220);
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, flash > 0 ? '#D9F4EA' : PALETTE.bumperLight);
    g.addColorStop(0.5, PALETTE.bumper);
    g.addColorStop(1, PALETTE.bumperDark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = PALETTE.bumperDark;
    ctx.stroke();

    // Bamboo spring rings
    ctx.strokeStyle = PALETTE.tntBand;
    ctx.lineWidth = 2;
    const rings = Math.max(2, Math.floor(w / 32));
    for (let i = 1; i <= rings; i += 1) {
      const rx = -w / 2 + (w * i) / (rings + 1);
      ctx.beginPath();
      ctx.moveTo(rx, -h / 2 + 1.5);
      ctx.lineTo(rx, h / 2 - 1.5);
      ctx.stroke();
    }
  } else if (meta.kind === 'tnt') {
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, '#D44D40');
    g.addColorStop(0.5, PALETTE.tnt);
    g.addColorStop(1, PALETTE.tntDark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = PALETTE.tntDark;
    ctx.stroke();

    // Gold hoops
    ctx.fillStyle = PALETTE.tntBand;
    ctx.fillRect(-w / 2 + 1, -h * 0.34, w - 2, 4);
    ctx.fillRect(-w / 2 + 1, h * 0.34 - 4, w - 2, 4);

    // Center calligraphy seal '爆'
    ctx.fillStyle = '#FFF5E1';
    ctx.font = `700 ${Math.min(18, Math.floor(Math.min(w, h) * 0.48))}px "Songti SC", "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('爆', 0, 1);

    // Glowing spark fuse
    const spark = 0.6 + 0.4 * Math.sin(time / 90 + part.id);
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.quadraticCurveTo(5, -h / 2 - 7, 8, -h / 2 - 5);
    ctx.strokeStyle = PALETTE.ropeDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -h / 2 - 5, 2.5 + spark * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 200, 72, ${0.7 + spark * 0.3})`;
    ctx.fill();
  } else if (meta.kind === 'platform') {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#E3D9CD');
    g.addColorStop(1, PALETTE.platform);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = PALETTE.platformEdge;
    ctx.stroke();

    // Crisp top bevel highlight
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, -h / 2 + 1.5);
    ctx.lineTo(w / 2 - 4, -h / 2 + 1.5);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (meta.kind === 'ink') {
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, '#33444D');
    g.addColorStop(0.55, PALETTE.ink);
    g.addColorStop(1, '#161F24');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = PALETTE.inkEdge;
    ctx.stroke();
    if (w > 22 && h > 16) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 5, -h / 2 + 2.5);
      ctx.lineTo(w / 2 - 5, -h / 2 + 2.5);
      ctx.strokeStyle = 'rgba(205, 224, 232, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function paintBody(ctx: CanvasRenderingContext2D, body: Matter.Body, time: number) {
  const parts = body.parts.length > 1 ? body.parts.slice(1) : [body];
  parts.forEach((part) => paintPart(ctx, part, time));
}

function paintLiveStroke(ctx: CanvasRenderingContext2D, points: Vec[]) {
  if (points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Real-time fitted shape blueprint preview while drawing
  const fitted = points.length >= 3 ? fitStrokeShape(points) : null;
  if (fitted && fitted.kind !== 'stroke') {
    ctx.save();
    ctx.fillStyle = 'rgba(33, 45, 51, 0.14)';
    ctx.strokeStyle = 'rgba(94, 139, 126, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    if (fitted.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(fitted.cx, fitted.cy, fitted.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (fitted.kind === 'rect') {
      ctx.translate(fitted.cx, fitted.cy);
      ctx.rotate(fitted.angle);
      roundRect(ctx, -fitted.w / 2, -fitted.h / 2, fitted.w, fitted.h, 6);
      ctx.fill();
      ctx.stroke();
    } else if (fitted.kind === 'triangle' || fitted.kind === 'polygon') {
      ctx.beginPath();
      fitted.vertices.forEach((v, idx) => {
        if (idx === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (fitted.kind === 'line') {
      ctx.translate(fitted.cx, fitted.cy);
      ctx.rotate(fitted.angle);
      roundRect(ctx, -fitted.length / 2, -STROKE / 2, fitted.length, STROKE, STROKE / 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Soft ink shadow
  ctx.strokeStyle = 'rgba(24, 34, 40, 0.16)';
  ctx.lineWidth = STROKE + 3;
  ctx.beginPath();
  ctx.moveTo(points[0].x + 2, points[0].y + 3);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x + 2, points[i].y + 3);
  ctx.stroke();

  // Main sumi stroke
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = STROKE;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();

  // Wet-ink center sheen
  ctx.strokeStyle = 'rgba(130, 165, 178, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(points[0].x - 1, points[0].y - 1.5);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x - 1, points[i].y - 1.5);
  ctx.stroke();

  // Brush nib halo (helps offset fingertip occlusion on iPhone!)
  const tip = points[points.length - 1];
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, STROKE * 0.95, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(200, 66, 56, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center of Gravity reticle
  const cog =
    fitted && (fitted.kind === 'circle' || fitted.kind === 'rect' || fitted.kind === 'triangle' || fitted.kind === 'polygon')
      ? { x: fitted.cx, y: fitted.cy }
      : computeStrokeCoG(points);
  if (cog && points.length > 3) {
    ctx.beginPath();
    ctx.arc(cog.x, cog.y, 5.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232, 196, 120, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cog.x - 9, cog.y);
    ctx.lineTo(cog.x + 9, cog.y);
    ctx.moveTo(cog.x, cog.y - 9);
    ctx.lineTo(cog.x, cog.y + 9);
    ctx.strokeStyle = 'rgba(232, 196, 120, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Subtle recognized shape pill inside bottom-right of draw zone
  if (fitted) {
    const text = `拟形 · ${fitted.label}`;
    ctx.font = '600 12px "Avenir Next", "PingFang SC", sans-serif';
    const tw = ctx.measureText(text).width + 20;
    const px = DRAW.x + DRAW.w - tw - 10;
    const py = DRAW.y + DRAW.h - 32;
    roundRect(ctx, px, py, tw, 24, 12);
    ctx.fillStyle = 'rgba(247, 241, 232, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 139, 126, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#2B4C43';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, px + tw / 2, py + 12.5);
  }

  ctx.restore();
}

function paintGhostStroke(ctx: CanvasRenderingContext2D, points: Vec[], time: number) {
  if (points.length < 2) return;
  // Total path length
  const cumLen: number[] = [0];
  for (let i = 1; i < points.length; i += 1) {
    cumLen.push(cumLen[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const total = cumLen[cumLen.length - 1];
  if (total < 1) return;

  const cycle = (time % 2400) / 2400; // 0..1
  const drawProgress = Math.min(1, cycle / 0.72);
  const fadeAlpha = cycle > 0.85 ? 1 - (cycle - 0.85) / 0.15 : 1;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Full faint dashed template
  ctx.strokeStyle = `rgba(200, 66, 56, ${0.24 * fadeAlpha})`;
  ctx.lineWidth = STROKE * 0.72;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Animated tracing stroke
  const targetLen = total * drawProgress;
  let head: Vec = points[0];
  ctx.strokeStyle = `rgba(200, 66, 56, ${0.52 * fadeAlpha})`;
  ctx.lineWidth = STROKE * 0.56;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    if (cumLen[i] <= targetLen) {
      ctx.lineTo(points[i].x, points[i].y);
      head = points[i];
    } else {
      const seg = cumLen[i] - cumLen[i - 1];
      const frac = seg > 0 ? (targetLen - cumLen[i - 1]) / seg : 0;
      head = {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * frac,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * frac,
      };
      ctx.lineTo(head.x, head.y);
      break;
    }
  }
  ctx.stroke();

  // Animated brush nib dot
  ctx.beginPath();
  ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(200, 66, 56, ${0.85 * fadeAlpha})`;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(head.x, head.y, 12, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(200, 66, 56, ${0.35 * fadeAlpha})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function paintMechanisms(ctx: CanvasRenderingContext2D, sim: PhysicsSim) {
  // Pendulum brass rods
  for (const pend of sim.pendulums) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pend.anchor.x, pend.anchor.y);
    ctx.lineTo(pend.bob.position.x, pend.bob.position.y);
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Braided hemp ropes
  for (const rope of sim.ropes) {
    if (rope.broken) continue;
    const attach = sim.ropeAttachPoint(rope);
    const dx = attach.x - rope.anchor.x;
    const dy = attach.y - rope.anchor.y;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(rope.anchor.x, rope.anchor.y);
    ctx.rotate(angle);
    // Base cord
    ctx.strokeStyle = PALETTE.ropeDark;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Anchor brass ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(rope.anchor.x, rope.anchor.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.brass;
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Knot on body
    ctx.beginPath();
    ctx.arc(attach.x, attach.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ropeDark;
    ctx.fill();
    ctx.restore();
  }
}

function paintPivots(ctx: CanvasRenderingContext2D, sim: PhysicsSim) {
  for (const p of sim.pivots) {
    ctx.save();
    if (p.kind === 'seesaw') {
      // Carved stone triangular fulcrum below pivot
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 2);
      ctx.lineTo(p.x + 20, p.y + 28);
      ctx.lineTo(p.x - 20, p.y + 28);
      ctx.closePath();
      ctx.fillStyle = PALETTE.stone;
      ctx.fill();
      ctx.strokeStyle = PALETTE.stoneDark;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    // Brass bolt hub
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.kind === 'spinner' ? 9 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.brass;
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#F6E4B8';
    ctx.fill();
    ctx.restore();
  }
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  sim: PhysicsSim,
  extras: {
    stroke: Vec[] | null;
    particles: Particle[];
    flashes: ImpactFlash[];
    stamps: FloatingStamp[];
    shakeX: number;
    shakeY: number;
    drawing: boolean;
    hintTier: HintTier;
    slowMoFactor: number;
    time: number;
  },
) {
  const layout = layoutOf(cssW, cssH);
  const chap = chapterOf(sim.level.chapter);

  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = chap.deskBg;
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.save();
  ctx.translate(extras.shakeX, extras.shakeY);
  ctx.translate(layout.offsetX, layout.offsetY);
  ctx.scale(layout.scale, layout.scale);

  // Paper shadow & sheet
  roundRect(ctx, 5, 6, WORLD.width - 10, WORLD.height - 10, 22);
  ctx.fillStyle = 'rgba(65, 50, 34, 0.1)';
  ctx.fill();

  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 20);
  ctx.fillStyle = chap.paperBg;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Tactile rice-paper grain overlay
  const pat = getPaperPattern(ctx);
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  // Subtle stationery watermark seal in bottom corner
  ctx.save();
  ctx.globalAlpha = 0.055;
  ctx.strokeStyle = chap.accent;
  ctx.lineWidth = 2;
  roundRect(ctx, WORLD.width - 68, WORLD.height - 68, 46, 46, 8);
  ctx.stroke();
  ctx.fillStyle = chap.accent;
  ctx.font = '700 26px "Songti SC", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chap.sealChar, WORLD.width - 45, WORLD.height - 44);
  ctx.restore();

  // Draw zone box
  ctx.save();
  roundRect(ctx, DRAW.x, DRAW.y, DRAW.w, DRAW.h, 16);
  ctx.fillStyle = extras.drawing ? 'rgba(33, 45, 51, 0.035)' : chap.paperTint;
  ctx.fill();
  ctx.strokeStyle = extras.drawing ? chap.accent : PALETTE.dash;
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.setLineDash([]);

  // Corner tag inside draw zone
  ctx.fillStyle = 'rgba(110, 96, 82, 0.45)';
  ctx.font = '600 11px "Avenir Next", "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('落 墨 区', DRAW.x + 14, DRAW.y + 22);
  ctx.restore();

  // Idle / Hint guidance
  const showIdlePrompt = !extras.drawing && !sim.thrown;
  if (showIdlePrompt) {
    ctx.save();
    ctx.textAlign = 'center';
    if (extras.hintTier >= 1) {
      ctx.fillStyle = PALETTE.hint;
      ctx.font = '600 17px "Iowan Old Style", "Songti SC", "Noto Serif SC", serif';
      ctx.fillText(sim.level.hint, WORLD.width / 2, DRAW.y + DRAW.h * 0.45);
    } else {
      ctx.fillStyle = 'rgba(92, 80, 68, 0.56)';
      ctx.font = '600 16px "Iowan Old Style", "Songti SC", "Noto Serif SC", serif';
      ctx.fillText(sim.level.index === 1 ? sim.level.hint : '在此一笔成形，松手落墨破阵', WORLD.width / 2, DRAW.y + DRAW.h * 0.46);
    }
    ctx.fillStyle = 'rgba(110, 96, 82, 0.46)';
    ctx.font = '12.5px "Avenir Next", "PingFang SC", sans-serif';
    ctx.fillText('按住拖动绘制 · 剩余墨水越多星级越高', WORLD.width / 2, DRAW.y + DRAW.h * 0.46 + 26);
    ctx.restore();
  }

  // Tier 2 Hint: Focus Point pulse ring & subtle vertical drop line
  if (showIdlePrompt && (extras.hintTier >= 2 || sim.level.index === 1)) {
    const fp = sim.level.focusPoint;
    const pulse = 0.5 + 0.5 * Math.sin(extras.time / 340);
    ctx.save();
    ctx.strokeStyle = `rgba(200, 66, 56, ${0.26 + pulse * 0.34})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(fp.x, fp.y, 18 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle vertical plumb line down from focus point
    if (fp.y < DRAW.y + DRAW.h) {
      ctx.beginPath();
      ctx.moveTo(fp.x, fp.y + 22);
      ctx.lineTo(fp.x, Math.min(WORLD.height - 80, fp.y + 180));
      ctx.strokeStyle = `rgba(200, 66, 56, ${0.14 + pulse * 0.12})`;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tier 3 Hint: Animated Ghost Stroke template
  if (showIdlePrompt && extras.hintTier >= 3) {
    paintGhostStroke(ctx, sim.level.solutionStroke, extras.time);
  }

  // Paint ropes & pendulum rods behind bodies
  paintMechanisms(ctx, sim);

  // Paint physics bodies layered cleanly
  const bodies = Matter.Composite.allBodies(sim.world);
  const back: Matter.Body[] = [];
  const front: Matter.Body[] = [];
  for (const body of bodies) {
    const k = metaOf(body)?.kind ?? body.label;
    if (k === 'target' || k === 'jade' || k === 'tnt') front.push(body);
    else back.push(body);
  }
  back.forEach((b) => paintBody(ctx, b, extras.time));
  front.forEach((b) => paintBody(ctx, b, extras.time));

  // Brass pivots on top of mechanisms
  paintPivots(ctx, sim);

  // Active stroke being drawn
  if (extras.stroke && extras.stroke.length > 0) {
    paintLiveStroke(ctx, extras.stroke);
  }

  // Impact flashes & shockwave rings
  for (const flash of extras.flashes) {
    const t = Math.max(0, flash.life / flash.max);
    ctx.save();
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, (1 - t) * flash.radius + 8, 0, Math.PI * 2);
    ctx.strokeStyle = flash.color;
    ctx.globalAlpha = t * 0.6;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = flash.color;
    ctx.globalAlpha = t * 0.24;
    ctx.fill();
    ctx.restore();
  }

  // Multi-shape particles
  for (const p of extras.particles) {
    const t = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = t;
    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    } else if (p.shape === 'shard') {
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 0.7);
      ctx.lineTo(p.size * 0.6, p.size * 0.5);
      ctx.lineTo(-p.size * 0.55, p.size * 0.35);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
    } else if (p.shape === 'ring') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1.8 - t), 0, Math.PI * 2);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      const pw = p.w ?? p.size;
      const ph = p.h ?? p.size;
      ctx.fillStyle = p.color;
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    }
    ctx.restore();
  }

  // Calligraphy floating impact stamps ('破', '轰', '断', '碎')
  for (const st of extras.stamps) {
    const t = Math.max(0, st.life / st.max);
    const scale = 0.85 + (1 - t) * 0.35;
    ctx.save();
    ctx.translate(st.x, st.y - (1 - t) * 26);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, t * 1.4);
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 2;
    roundRect(ctx, -18, -18, 36, 36, 7);
    ctx.fillStyle = 'rgba(247, 241, 232, 0.88)';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = st.color;
    ctx.font = '700 20px "Songti SC", "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.text, 0, 1);
    ctx.restore();
  }

  // Cinematic slow-motion warm vignette on final target clear
  if (extras.slowMoFactor < 0.9) {
    const strength = (1 - extras.slowMoFactor) * 0.35;
    const vg = ctx.createRadialGradient(
      WORLD.width / 2,
      WORLD.height / 2,
      WORLD.width * 0.25,
      WORLD.width / 2,
      WORLD.height / 2,
      WORLD.height * 0.65,
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(200, 66, 56, ${strength})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  ctx.restore();
  ctx.restore();
}
