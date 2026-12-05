import Matter from 'matter-js';
import {
  DRAW,
  PALETTE,
  STROKE,
  WORLD,
  type ImpactFlash,
  type LevelDef,
  type Particle,
  type Vec,
} from './types';

type Meta = {
  kind: 'wood' | 'stone' | 'target' | 'platform' | 'ink';
  shape: 'rect' | 'circle';
  w: number;
  h: number;
};

export type Layout = {
  scale: number;
  offsetX: number;
  offsetY: number;
};

export function layoutOf(cssW: number, cssH: number): Layout {
  const scale = Math.min(cssW / WORLD.width, cssH / WORLD.height);
  const paperW = WORLD.width * scale;
  const paperH = WORLD.height * scale;
  return {
    scale,
    offsetX: (cssW - paperW) / 2,
    offsetY: (cssH - paperH) / 2,
  };
}

function metaOf(body: Matter.Body): Meta | undefined {
  return (body.plugin as { game?: Meta }).game;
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

function paintPart(ctx: CanvasRenderingContext2D, part: Matter.Body) {
  const meta = metaOf(part);
  if (!meta) return;
  ctx.save();
  ctx.translate(part.position.x, part.position.y);
  ctx.rotate(part.angle);

  if (meta.shape === 'circle') {
    const r = meta.w / 2;
    ctx.beginPath();
    ctx.arc(3, 4, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(70, 50, 40, 0.12)';
    ctx.fill();
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r);
    grad.addColorStop(0, PALETTE.targetLight);
    grad.addColorStop(0.55, PALETTE.target);
    grad.addColorStop(1, '#8E2E28');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.32, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
    ctx.restore();
    return;
  }

  const { w, h } = meta;
  const radius = meta.kind === 'platform' ? 4 : Math.min(7, w / 4, h / 4);
  ctx.translate(2.5, 4);
  roundRect(ctx, -w / 2, -h / 2, w, h, radius);
  ctx.fillStyle = 'rgba(70, 50, 40, 0.1)';
  ctx.fill();
  ctx.translate(-2.5, -4);

  let fill = PALETTE.wood;
  let edge = PALETTE.woodDark;
  if (meta.kind === 'stone') {
    fill = PALETTE.stone;
    edge = PALETTE.stoneDark;
  } else if (meta.kind === 'platform') {
    fill = PALETTE.platform;
    edge = '#B7AA9C';
  } else if (meta.kind === 'ink') {
    fill = PALETTE.ink;
    edge = PALETTE.inkEdge;
  }

  roundRect(ctx, -w / 2, -h / 2, w, h, radius);
  if (meta.kind === 'wood') {
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, PALETTE.woodLight);
    g.addColorStop(0.45, PALETTE.wood);
    g.addColorStop(1, '#B89374');
    ctx.fillStyle = g;
  } else if (meta.kind === 'stone') {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, PALETTE.stoneLight);
    g.addColorStop(1, PALETTE.stone);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = fill;
  }
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = edge;
  ctx.stroke();

  if (meta.kind === 'wood' && w > 28 && h > 10) {
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(120, 80, 50, 0.28)';
    ctx.lineWidth = 1;
    const lines = h > w ? 3 : 2;
    for (let i = 0; i < lines; i += 1) {
      const t = (i + 1) / (lines + 1) - 0.5;
      if (w >= h) {
        ctx.moveTo(-w * 0.35, t * h);
        ctx.lineTo(w * 0.35, t * h);
      } else {
        ctx.moveTo(t * w, -h * 0.35);
        ctx.lineTo(t * w, h * 0.35);
      }
    }
    ctx.stroke();
  }

  if (meta.kind === 'stone') {
    const seed = part.id || 1;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 3; i += 1) {
      const n = Math.abs(Math.sin(seed * 12.9898 + i * 78.233)) ;
      const m = Math.abs(Math.sin(seed * 4.1414 + i * 19.19));
      ctx.fillRect(-w / 2 + n * w * 0.8, -h / 2 + m * h * 0.7, 2.2, 2.2);
    }
  }

  ctx.restore();
}

function paintBody(ctx: CanvasRenderingContext2D, body: Matter.Body) {
  const parts = body.parts.length > 1 ? body.parts.slice(1) : [body];
  parts.forEach((part) => paintPart(ctx, part));
}

function paintStroke(ctx: CanvasRenderingContext2D, points: Vec[]) {
  if (points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = STROKE;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(points[points.length - 1].x, points[points.length - 1].y, STROKE / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  world: Matter.World,
  extras: {
    level: LevelDef;
    stroke: Vec[] | null;
    particles: Particle[];
    flashes: ImpactFlash[];
    shakeX: number;
    shakeY: number;
    drawing: boolean;
    showHint: boolean;
    time: number;
  },
) {
  const layout = layoutOf(cssW, cssH);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = PALETTE.desk;
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.save();
  ctx.translate(extras.shakeX, extras.shakeY);
  ctx.translate(layout.offsetX, layout.offsetY);
  ctx.scale(layout.scale, layout.scale);

  roundRect(ctx, 8, 8, WORLD.width - 16, WORLD.height - 16, 22);
  ctx.fillStyle = 'rgba(80, 60, 40, 0.08)';
  ctx.fill();

  roundRect(ctx, 0, 0, WORLD.width, WORLD.height, 20);
  ctx.fillStyle = PALETTE.paper;
  ctx.fill();
  ctx.save();
  ctx.clip();

  ctx.save();
  ctx.strokeStyle = PALETTE.dash;
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 1.5;
  roundRect(ctx, DRAW.x, DRAW.y, DRAW.w, DRAW.h, 16);
  ctx.stroke();
  ctx.fillStyle = 'rgba(198, 168, 136, 0.06)';
  ctx.fill();
  ctx.restore();

  if (extras.showHint) {
    ctx.fillStyle = PALETTE.hint;
    ctx.textAlign = 'center';
    ctx.font = '600 20px "Iowan Old Style", Palatino, "Songti SC", serif';
    ctx.fillText(extras.level.hint, WORLD.width / 2, DRAW.y + DRAW.h * 0.46);
    ctx.font = '14px "Avenir Next", "PingFang SC", sans-serif';
    ctx.fillText('按住拖动，松手后墨水会变成重物', WORLD.width / 2, DRAW.y + DRAW.h * 0.46 + 28);
  }

  if (extras.level.guide && extras.showHint) {
    const g = extras.level.guide;
    const pulse = 0.5 + 0.5 * Math.sin(extras.time / 380);
    ctx.save();
    ctx.strokeStyle = `rgba(198, 69, 60, ${0.25 + pulse * 0.35})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(g.x, g.y, 18 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (extras.level.fulcrum) {
    const f = extras.level.fulcrum;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 28);
    ctx.lineTo(f.x + 26, f.y + 8);
    ctx.lineTo(f.x - 26, f.y + 8);
    ctx.closePath();
    ctx.fillStyle = PALETTE.stone;
    ctx.fill();
    ctx.strokeStyle = PALETTE.stoneDark;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  const bodies = Matter.Composite.allBodies(world);
  const targets: Matter.Body[] = [];
  const rest: Matter.Body[] = [];
  bodies.forEach((body) => {
    if (body.label === 'wall') return;
    if (body.label === 'target') targets.push(body);
    else rest.push(body);
  });
  rest.forEach((body) => paintBody(ctx, body));
  targets.forEach((body) => paintBody(ctx, body));

  if (extras.stroke && extras.stroke.length > 0) paintStroke(ctx, extras.stroke);

  extras.flashes.forEach((flash) => {
    const t = flash.life / flash.max;
    ctx.beginPath();
    ctx.fillStyle = `rgba(255, 244, 230, ${t * 0.45})`;
    ctx.arc(flash.x, flash.y, (1 - t) * 10 + 6, 0, Math.PI * 2);
    ctx.fill();
  });

  extras.particles.forEach((p) => {
    const t = p.life / p.max;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, t);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    ctx.restore();
  });

  ctx.restore();
  ctx.restore();
}
