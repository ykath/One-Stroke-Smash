import type { BlockDef, BlockKind, Vec } from '../types';

export function rect(
  id: string,
  kind: BlockKind,
  x: number,
  y: number,
  w: number,
  h: number,
  extra?: Partial<BlockDef>,
): BlockDef {
  return { id, kind, shape: 'rect', x, y, w, h, ...extra };
}

export function platform(id: string, x: number, y: number, w: number, h = 18, angle = 0): BlockDef {
  return { id, kind: 'platform', shape: 'rect', x, y, w, h, angle, static: true };
}

export function ball(id: string, x: number, y: number, radius = 18): BlockDef {
  return { id, kind: 'target', shape: 'circle', x, y, w: radius * 2, h: radius * 2, radius };
}

export function jade(id: string, x: number, y: number, radius = 17): BlockDef {
  return { id, kind: 'jade', shape: 'circle', x, y, w: radius * 2, h: radius * 2, radius };
}

export function stack(
  prefix: string,
  kind: BlockKind,
  x: number,
  bottomY: number,
  count: number,
  w: number,
  h: number,
): BlockDef[] {
  const blocks: BlockDef[] = [];
  for (let i = 0; i < count; i += 1) {
    blocks.push({
      id: `${prefix}${i}`,
      kind,
      shape: 'rect',
      x,
      y: bottomY - h / 2 - i * h,
      w,
      h,
    });
  }
  return blocks;
}

export function denseLine(a: Vec, b: Vec, steps = 8): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return pts;
}

export function polyline(vertices: Vec[], stepsPerSeg = 6): Vec[] {
  if (vertices.length < 2) return vertices;
  const out: Vec[] = [];
  for (let i = 1; i < vertices.length; i += 1) {
    const seg = denseLine(vertices[i - 1], vertices[i], stepsPerSeg);
    if (i > 1) seg.shift();
    out.push(...seg);
  }
  return out;
}

export function compactMass(cx: number, cy: number, rx = 24, ry = 18): Vec[] {
  return polyline(
    [
      { x: cx - rx, y: cy - ry },
      { x: cx + rx, y: cy - ry },
      { x: cx + rx, y: cy + ry },
      { x: cx - rx, y: cy + ry },
      { x: cx - rx, y: cy - ry * 0.4 },
    ],
    4,
  );
}

export function compactCircle(cx: number, cy: number, radius = 26, steps = 28): Vec[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return { x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius };
  });
}
