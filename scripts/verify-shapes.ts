import { LEVELS } from '../src/game/levels';
import { metaOf, PhysicsSim } from '../src/game/physics';
import { fitStrokeShape } from '../src/game/shapeFit';
import type { Vec } from '../src/game/types';

function densePolyline(verts: Vec[], stepPx = 3.5): Vec[] {
  const out: Vec[] = [{ ...verts[0] }];
  for (let i = 1; i < verts.length; i += 1) {
    const a = verts[i - 1];
    const b = verts[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(d / stepPx));
    for (let k = 1; k <= n; k += 1) {
      out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    }
  }
  return out;
}

// Simulate 120Hz dense iPhone touch points (~3-4px apart!)
const tests: { name: string; points: Vec[]; expectKind: string; expectShape: string }[] = [
  {
    name: '密点闭合圆 (120Hz Circle)',
    points: Array.from({ length: 72 }, (_, i) => {
      const a = (i / 71) * Math.PI * 1.94; // slightly open like real finger draw
      const wobble = Math.sin(i * 0.7) * 1.6;
      return { x: 260 + Math.cos(a) * (36 + wobble), y: 150 + Math.sin(a) * (36 + wobble) };
    }),
    expectKind: 'circle',
    expectShape: 'circle',
  },
  {
    name: '手绘三角形 (120Hz Triangle)',
    points: densePolyline(
      [
        { x: 260, y: 100 },
        { x: 315, y: 190 },
        { x: 205, y: 192 },
        { x: 256, y: 108 },
      ],
      3.5,
    ),
    expectKind: 'triangle',
    expectShape: 'polygon',
  },
  {
    name: '手绘斜矩形 (Tilted Rectangle)',
    points: densePolyline(
      [
        { x: 200, y: 140 },
        { x: 270, y: 110 },
        { x: 290, y: 158 },
        { x: 220, y: 188 },
        { x: 202, y: 144 },
      ],
      3.5,
    ),
    expectKind: 'rect',
    expectShape: 'rect',
  },
  {
    name: '手绘五边形 (Pentagon)',
    points: densePolyline(
      Array.from({ length: 6 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return { x: 260 + Math.cos(a) * 42, y: 150 + Math.sin(a) * 42 };
      }),
      3.5,
    ),
    expectKind: 'polygon',
    expectShape: 'polygon',
  },
  {
    name: '斜向直墨杆 (Diagonal Line)',
    points: densePolyline(
      [
        { x: 180, y: 120 },
        { x: 310, y: 210 },
      ],
      3.5,
    ),
    expectKind: 'line',
    expectShape: 'rect',
  },
  {
    name: '门字开放桥形 (Open U-Bridge)',
    points: densePolyline(
      [
        { x: 120, y: 250 },
        { x: 120, y: 165 },
        { x: 420, y: 165 },
        { x: 420, y: 250 },
      ],
      3.5,
    ),
    expectKind: 'stroke',
    expectShape: 'rect',
  },
];

let failed = 0;
console.log('\n=== Shape Fitting & 120Hz Touch Resampling Verification ===\n');
for (const t of tests) {
  const fitted = fitStrokeShape(t.points);
  const sim = new PhysicsSim(LEVELS[0]);
  const body = sim.dropStroke(t.points);
  const meta = body ? metaOf(body) ?? metaOf(body.parts[1] ?? body) : undefined;
  const partsCount = body ? (body.parts.length > 1 ? body.parts.length - 1 : 1) : 0;

  const ok =
    Boolean(fitted) &&
    fitted?.kind === t.expectKind &&
    Boolean(body) &&
    meta?.shape === t.expectShape &&
    (t.expectKind !== 'stroke' || partsCount >= 10);

  if (!ok) failed += 1;
  console.log(
    `[${ok ? 'PASS' : 'FAIL'}] ${t.name.padEnd(28)} | fitted: ${(fitted?.kind ?? 'null').padEnd(8)} (${fitted?.label ?? '-'}) | bodyShape: ${(meta?.shape ?? 'null').padEnd(7)} | parts: ${partsCount} | mass: ${body ? body.mass.toFixed(1) : '0'}`,
  );
  sim.destroy();
}

console.log(`\nSummary: ${tests.length - failed}/${tests.length} shape fitting tests passed.\n`);
if (failed > 0) process.exit(1);
