import type { Vec } from './types';

export type FittedShapeKind = 'circle' | 'triangle' | 'rect' | 'polygon' | 'line' | 'stroke';

export type FittedShape =
  | { kind: 'circle'; cx: number; cy: number; radius: number; label: string }
  | { kind: 'triangle'; cx: number; cy: number; vertices: Vec[]; label: string }
  | { kind: 'rect'; cx: number; cy: number; w: number; h: number; angle: number; label: string }
  | { kind: 'polygon'; cx: number; cy: number; vertices: Vec[]; label: string }
  | { kind: 'line'; cx: number; cy: number; length: number; angle: number; label: string }
  | { kind: 'stroke'; points: Vec[]; label: string };

/**
 * True arc-length resampling: preserves every curve and corner even when
 * consecutive 120Hz touchscreen points are only 2-5px apart.
 */
export function resampleArcLength(points: Vec[], spacing: number): Vec[] {
  if (points.length === 0) return [];
  if (points.length === 1) return [{ ...points[0] }];

  const out: Vec[] = [{ ...points[0] }];
  let carry = 0;

  for (let i = 1; i < points.length; i += 1) {
    let ax = points[i - 1].x;
    let ay = points[i - 1].y;
    const bx = points[i].x;
    const by = points[i].y;
    let dx = bx - ax;
    let dy = by - ay;
    let segLen = Math.hypot(dx, dy);
    if (segLen < 1e-6) continue;

    while (carry + segLen >= spacing) {
      const need = spacing - carry;
      const t = need / segLen;
      const nx = ax + dx * t;
      const ny = ay + dy * t;
      out.push({ x: nx, y: ny });
      ax = nx;
      ay = ny;
      dx = bx - ax;
      dy = by - ay;
      segLen = Math.hypot(dx, dy);
      carry = 0;
    }
    carry += segLen;
  }

  const last = points[points.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > 2) {
    out.push({ ...last });
  }
  return out;
}

export function polylineLength(points: Vec[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i += 1) {
    sum += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return sum;
}

function cross(o: Vec, a: Vec, b: Vec): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Monotone chain convex hull in CCW order (screen coords: y-down). */
export function convexHull(points: Vec[]): Vec[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));
  const sorted = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const lower: Vec[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Vec[] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

export function polygonArea(verts: Vec[]): number {
  if (verts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < verts.length; i += 1) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

export function polygonCentroid(verts: Vec[]): Vec {
  if (verts.length === 0) return { x: 0, y: 0 };
  if (verts.length < 3) {
    return {
      x: verts.reduce((s, p) => s + p.x, 0) / verts.length,
      y: verts.reduce((s, p) => s + p.y, 0) / verts.length,
    };
  }
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < verts.length; i += 1) {
    const p0 = verts[i];
    const p1 = verts[(i + 1) % verts.length];
    const f = p0.x * p1.y - p1.x * p0.y;
    a += f;
    cx += (p0.x + p1.x) * f;
    cy += (p0.y + p1.y) * f;
  }
  if (Math.abs(a) < 1e-4) {
    return {
      x: verts.reduce((s, p) => s + p.x, 0) / verts.length,
      y: verts.reduce((s, p) => s + p.y, 0) / verts.length,
    };
  }
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

function pointToLineDist(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
}

function simplifyRDP(points: Vec[], eps: number): Vec[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let idx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i += 1) {
    const d = pointToLineDist(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > eps) {
    const left = simplifyRDP(points.slice(0, idx + 1), eps);
    const right = simplifyRDP(points.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function segmentsIntersect(a1: Vec, a2: Vec, b1: Vec, b2: Vec): boolean {
  const d1 = cross(b1, b2, a1);
  const d2 = cross(b1, b2, a2);
  const d3 = cross(a1, a2, b1);
  const d4 = cross(a1, a2, b2);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function hasSelfIntersection(points: Vec[]): boolean {
  if (points.length < 6) return false;
  for (let i = 0; i < points.length - 3; i += 1) {
    for (let j = i + 2; j < points.length - 1; j += 1) {
      if (i === 0 && j === points.length - 2) continue;
      if (segmentsIntersect(points[i], points[i + 1], points[j], points[j + 1])) return true;
    }
  }
  return false;
}

/** Minimum-area oriented bounding box from convex hull edges. */
function minAreaOBB(hull: Vec[]): { cx: number; cy: number; w: number; h: number; angle: number; area: number } {
  let best = { cx: 0, cy: 0, w: 0, h: 0, angle: 0, area: Infinity };
  for (let i = 0; i < hull.length; i += 1) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of hull) {
      const rx = p.x * cos - p.y * sin;
      const ry = p.x * sin + p.y * cos;
      if (rx < minX) minX = rx;
      if (rx > maxX) maxX = rx;
      if (ry < minY) minY = ry;
      if (ry > maxY) maxY = ry;
    }
    const w = maxX - minX;
    const h = maxY - minY;
    const area = w * h;
    if (area < best.area) {
      const rcx = (minX + maxX) / 2;
      const rcy = (minY + maxY) / 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      best = {
        cx: rcx * cosA - rcy * sinA,
        cy: rcx * sinA + rcy * cosA,
        w,
        h,
        angle,
        area,
      };
    }
  }
  return best;
}

/** Largest-area inscribed triangle on a small convex hull. */
function maxAreaTriangle(hull: Vec[]): { verts: Vec[]; area: number } {
  const n = hull.length;
  if (n <= 3) return { verts: hull, area: polygonArea(hull) };
  let bestArea = -1;
  let bestVerts: Vec[] = [hull[0], hull[1], hull[2]];
  for (let i = 0; i < n - 2; i += 1) {
    for (let j = i + 1; j < n - 1; j += 1) {
      for (let k = j + 1; k < n; k += 1) {
        const area = Math.abs(cross(hull[i], hull[j], hull[k])) * 0.5;
        if (area > bestArea) {
          bestArea = area;
          bestVerts = [hull[i], hull[j], hull[k]];
        }
      }
    }
  }
  return { verts: bestVerts, area: bestArea };
}

/** Simplify a convex hull to at most maxVerts well-spaced vertices for clean Matter.js physics. */
function reduceConvexPolygon(hull: Vec[], maxVerts = 8): Vec[] {
  let verts = hull.map((p) => ({ ...p }));
  // Remove vertices with very short edges or nearly-collinear turns
  let changed = true;
  while (changed && verts.length > 3) {
    changed = false;
    let worstIdx = -1;
    let worstScore = Infinity;
    for (let i = 0; i < verts.length; i += 1) {
      const prev = verts[(i - 1 + verts.length) % verts.length];
      const curr = verts[i];
      const next = verts[(i + 1) % verts.length];
      const triArea = Math.abs(cross(prev, curr, next)) * 0.5;
      const edgeLen = Math.min(
        Math.hypot(curr.x - prev.x, curr.y - prev.y),
        Math.hypot(next.x - curr.x, next.y - curr.y),
      );
      if (edgeLen < 12 || verts.length > maxVerts) {
        if (triArea < worstScore) {
          worstScore = triArea;
          worstIdx = i;
        }
      }
    }
    if (worstIdx >= 0) {
      verts.splice(worstIdx, 1);
      changed = true;
    }
  }
  return verts;
}

/**
 * Classifies a raw user stroke into the best-fitting solid geometric shape
 * (circle, triangle, oriented rectangle, convex polygon) or faithful open stroke / rod.
 */
export function fitStrokeShape(rawPoints: Vec[]): FittedShape | null {
  if (rawPoints.length < 2) return null;
  const totalLen = polylineLength(rawPoints);
  if (totalLen < 16) return null;

  const sampled = resampleArcLength(rawPoints, 10);
  if (sampled.length < 2) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of sampled) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const bboxW = maxX - minX;
  const bboxH = maxY - minY;
  const bboxDiag = Math.hypot(bboxW, bboxH);

  // 1. Check if it's a clean straight line/rod first
  const start = sampled[0];
  const end = sampled[sampled.length - 1];
  const endDist = Math.hypot(end.x - start.x, end.y - start.y);
  let maxLineDev = 0;
  for (const p of sampled) {
    const d = pointToLineDist(p, start, end);
    if (d > maxLineDev) maxLineDev = d;
  }
  if (endDist >= 16 && endDist / totalLen >= 0.92 && maxLineDev <= Math.max(9, endDist * 0.08)) {
    return {
      kind: 'line',
      cx: (start.x + end.x) / 2,
      cy: (start.y + end.y) / 2,
      length: endDist,
      angle: Math.atan2(end.y - start.y, end.x - start.x),
      label: '直墨杆',
    };
  }

  // 2. Determine whether the stroke forms a closed (or nearly-closed) 2D shape
  const hull = convexHull(sampled);
  const hullArea = polygonArea(hull);
  const obb = hull.length >= 3 ? minAreaOBB(hull) : null;
  const obbMinDim = obb ? Math.min(obb.w, obb.h) : 0;

  const coarse = simplifyRDP(sampled, 6);
  const loopCloses = endDist <= Math.max(38, bboxDiag * 0.36) || hasSelfIntersection(coarse);
  const isClosedSolid =
    loopCloses &&
    totalLen >= 68 &&
    hull.length >= 3 &&
    hullArea >= 420 &&
    obb !== null &&
    obbMinDim >= 20;

  if (isClosedSolid && obb) {
    // Analyze circularity using centroid & radial uniformity of the perimeter points
    const centroid = polygonCentroid(hull);
    const radii = sampled.map((p) => Math.hypot(p.x - centroid.x, p.y - centroid.y));
    const meanR = radii.reduce((s, r) => s + r, 0) / radii.length;
    const variance = radii.reduce((s, r) => s + (r - meanR) ** 2, 0) / radii.length;
    const radialCV = meanR > 1 ? Math.sqrt(variance) / meanR : 1;
    const aspect = Math.min(obb.w, obb.h) / Math.max(obb.w, obb.h);
    const circleFill = hullArea / (Math.PI * meanR * meanR);

    // Detect crisp polygon corners so sharp-edged pentagons/hexagons stay polygons rather than circles
    const polyApprox = simplifyRDP(sampled, Math.max(4, meanR * 0.14));
    let sharpCorners = 0;
    for (let i = 1; i < polyApprox.length - 1; i += 1) {
      const a = polyApprox[i - 1];
      const b = polyApprox[i];
      const c = polyApprox[i + 1];
      const v1x = b.x - a.x;
      const v1y = b.y - a.y;
      const v2x = c.x - b.x;
      const v2y = c.y - b.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 > 10 && l2 > 10) {
        const cosAng = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
        const turnDeg = (Math.acos(cosAng) * 180) / Math.PI;
        if (turnDeg >= 52) sharpCorners += 1;
      }
    }

    // 2a. Circle fit: uniform radius, round aspect ratio, and smooth perimeter (few sharp corners)
    if (
      radialCV <= 0.145 &&
      aspect >= 0.74 &&
      circleFill >= 0.8 &&
      circleFill <= 1.18 &&
      meanR >= 14 &&
      sharpCorners <= 2
    ) {
      return {
        kind: 'circle',
        cx: centroid.x,
        cy: centroid.y,
        radius: Math.max(14, Math.min(96, meanR)),
        label: '实心圆球',
      };
    }

    // Check triangle vs rectangle fit on the convex hull
    const tri = maxAreaTriangle(hull);
    const triCoverage = hullArea > 0 ? tri.area / hullArea : 0;
    const rectCoverage = obb.area > 0 ? hullArea / obb.area : 0;

    // 2b. Triangle fit: largest inscribed triangle covers >= 85% of hull AND beats rectangle
    if (triCoverage >= 0.85 && triCoverage >= rectCoverage - 0.02) {
      const tCenter = polygonCentroid(tri.verts);
      return {
        kind: 'triangle',
        cx: tCenter.x,
        cy: tCenter.y,
        vertices: tri.verts,
        label: '实心三角',
      };
    }

    // 2c. Oriented Rectangle / Square fit: hull fills >= 82% of minimum-area OBB
    if (rectCoverage >= 0.82) {
      return {
        kind: 'rect',
        cx: obb.cx,
        cy: obb.cy,
        w: Math.max(20, obb.w),
        h: Math.max(20, obb.h),
        angle: obb.angle,
        label: aspect >= 0.78 ? '实心方印' : '实心墨块',
      };
    }

    // 2d. General Solid Convex Polygon (pentagon, diamond, trapezoid, boulder...)
    const polyVerts = reduceConvexPolygon(hull, 8);
    if (polyVerts.length >= 3) {
      const pCenter = polygonCentroid(polyVerts);
      return {
        kind: 'polygon',
        cx: pCenter.x,
        cy: pCenter.y,
        vertices: polyVerts,
        label: '实心多边形',
      };
    }
  }

  // 3. Open curved / hooked / bridge stroke (e.g. L-hook, U-bridge, arc)
  const strokePts = resampleArcLength(rawPoints, 14);
  return {
    kind: 'stroke',
    points: strokePts,
    label: '自由墨形',
  };
}
