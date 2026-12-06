import Matter from 'matter-js';
import {
  fitStrokeShape,
  polygonArea,
  resampleArcLength,
  type FittedShape,
} from './shapeFit';
import {
  DRAW,
  FIXED_DT,
  INK_DENSITY,
  STROKE,
  WORLD,
  type BlockDef,
  type BodyKind,
  type FailReason,
  type LevelDef,
  type Vec,
} from './types';

export type BodyMeta = {
  id: string;
  kind: BodyKind;
  shape: 'rect' | 'circle' | 'polygon';
  w: number;
  h: number;
  sides?: number;
  hp: number;
  maxHp: number;
  damaged: boolean;
  bumperFlash?: number;
};

export type ActiveRope = {
  id: string;
  anchor: Vec;
  body: Matter.Body;
  bodyOffset: Vec;
  constraint: Matter.Constraint;
  breakable: boolean;
  broken: boolean;
};

export type ActivePendulum = {
  id: string;
  anchor: Vec;
  bob: Matter.Body;
  constraint: Matter.Constraint;
};

export type PivotMarker = {
  x: number;
  y: number;
  kind: 'seesaw' | 'spinner' | 'pin' | 'pendulum';
};

export type PhysicsEvent =
  | { type: 'hit'; x: number; y: number; force: number; kindA: BodyKind; kindB: BodyKind }
  | { type: 'crack'; x: number; y: number; kind: BodyKind }
  | { type: 'break_glass'; x: number; y: number }
  | { type: 'break_wood'; x: number; y: number }
  | { type: 'bumper'; x: number; y: number; force: number }
  | { type: 'rope_snap'; x: number; y: number }
  | { type: 'tnt_blast'; x: number; y: number; radius: number }
  | { type: 'target_smash'; x: number; y: number; remaining: number }
  | { type: 'target_out'; x: number; y: number; remaining: number }
  | { type: 'jade_broken'; x: number; y: number; reason: 'shatter' | 'fall' }
  | { type: 'win'; stars: 1 | 2 | 3; inkRatio: number }
  | { type: 'fail'; reason: FailReason };

export type SimPhase = 'play' | 'won' | 'retry';

export function starsForLevel(level: LevelDef, inkRatio: number): 1 | 2 | 3 {
  if (inkRatio >= level.starThresholds.three) return 3;
  if (inkRatio >= level.starThresholds.two) return 2;
  return 1;
}

export function metaOf(body: Matter.Body): BodyMeta | undefined {
  return (body.plugin as { game?: BodyMeta }).game;
}

function tag(body: Matter.Body, meta: BodyMeta) {
  (body.plugin as { game?: BodyMeta }).game = meta;
}

function materialFor(kind: BlockDef['kind']) {
  switch (kind) {
    case 'stone':
      return { density: 0.0038, friction: 0.94, frictionStatic: 1.0, restitution: 0.02, hp: Infinity };
    case 'glass':
      return { density: 0.0014, friction: 0.35, frictionStatic: 0.45, restitution: 0.06, hp: 1 };
    case 'ice':
      return { density: 0.0018, friction: 0.012, frictionStatic: 0.015, restitution: 0.04, hp: Infinity };
    case 'bumper':
      return { density: 0.01, friction: 0.15, frictionStatic: 0.2, restitution: 1.08, hp: Infinity };
    case 'tnt':
      return { density: 0.0018, friction: 0.72, frictionStatic: 0.85, restitution: 0.08, hp: 1 };
    case 'target':
      return { density: 0.0015, friction: 0.38, frictionStatic: 0.45, restitution: 0.34, hp: 1 };
    case 'jade':
      return { density: 0.0016, friction: 0.55, frictionStatic: 0.65, restitution: 0.12, hp: 1 };
    case 'platform':
      return { density: 0.02, friction: 0.95, frictionStatic: 1.0, restitution: 0.02, hp: Infinity };
    case 'wood':
    default:
      return { density: 0.0017, friction: 0.76, frictionStatic: 0.88, restitution: 0.04, hp: 2 };
  }
}

export function inDrawZone(p: Vec): boolean {
  return p.x >= DRAW.x && p.x <= DRAW.x + DRAW.w && p.y >= DRAW.y && p.y <= DRAW.y + DRAW.h;
}

export function clampDraw(p: Vec): Vec {
  return {
    x: Math.min(DRAW.x + DRAW.w, Math.max(DRAW.x, p.x)),
    y: Math.min(DRAW.y + DRAW.h, Math.max(DRAW.y, p.y)),
  };
}

export function pathLength(points: Vec[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

export function computeStrokeCoG(points: Vec[]): Vec | null {
  if (points.length === 0) return null;
  if (points.length === 1) return { ...points[0] };
  let sumX = 0;
  let sumY = 0;
  let sumW = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len <= 0) continue;
    sumX += ((a.x + b.x) / 2) * len;
    sumY += ((a.y + b.y) / 2) * len;
    sumW += len;
  }
  if (sumW <= 0) return { ...points[0] };
  return { x: sumX / sumW, y: sumY / sumW };
}

export function resamplePath(points: Vec[], spacing: number): Vec[] {
  return resampleArcLength(points, spacing);
}

function pointToSegmentDist(p: Vec, a: Vec, b: Vec): { dist: number; closest: Vec } {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) {
    return { dist: Math.hypot(p.x - a.x, p.y - a.y), closest: { ...a } };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  const cx = a.x + vx * t;
  const cy = a.y + vy * t;
  return { dist: Math.hypot(p.x - cx, p.y - cy), closest: { x: cx, y: cy } };
}

function rotateVec(v: Vec, angle: number): Vec {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

export class PhysicsSim {
  readonly engine: Matter.Engine;
  readonly world: Matter.World;
  readonly level: LevelDef;
  readonly bodiesById = new Map<string, Matter.Body>();
  readonly ropes: ActiveRope[] = [];
  readonly pendulums: ActivePendulum[] = [];
  readonly pivots: PivotMarker[] = [];

  private nextGroup = -20;
  private targetIds = new Set<number>();
  private removedTargets = new Set<number>();
  private jadeIds = new Set<number>();
  private detonatedTnts = new Set<number>();
  private pendingBlasts: { x: number; y: number; delayMs: number; sourceId: number }[] = [];
  private events: PhysicsEvent[] = [];

  thrown = false;
  inkLeft: number;
  inkRatio = 1;
  phase: SimPhase = 'play';
  failReason: FailReason | null = null;
  collisions = 0;
  stillForMs = 0;
  elapsedMs = 0;

  private settling = true;

  constructor(level: LevelDef) {
    this.level = level;
    this.inkLeft = level.ink;

    this.engine = Matter.Engine.create();
    this.engine.enableSleeping = true;
    this.engine.positionIterations = 14;
    this.engine.velocityIterations = 8;
    this.engine.constraintIterations = 4;
    this.engine.gravity.y = 1.15;
    this.world = this.engine.world;

    this.buildLevel();
    this.settleInitialScene();
    this.settling = false;

    Matter.Events.on(this.engine, 'collisionStart', this.handleCollision);
  }

  private allocGroup(): number {
    const g = this.nextGroup;
    this.nextGroup -= 1;
    return g;
  }

  private buildLevel() {
    const { level, world } = this;

    // Add blocks
    for (const def of level.blocks) {
      const mat = materialFor(def.kind);
      const isStatic = Boolean(def.static ?? (def.kind === 'platform' || def.kind === 'bumper'));
      const common: Matter.IBodyDefinition = {
        isStatic,
        angle: def.angle ?? 0,
        density: def.density ?? mat.density,
        friction: def.friction ?? mat.friction,
        frictionStatic: mat.frictionStatic,
        restitution: def.restitution ?? mat.restitution,
        label: def.kind,
        sleepThreshold: 45,
      };
      let body: Matter.Body;
      if (def.shape === 'circle') {
        const r = def.radius ?? def.w / 2;
        body = Matter.Bodies.circle(def.x, def.y, r, common);
        tag(body, {
          id: def.id,
          kind: def.kind,
          shape: 'circle',
          w: r * 2,
          h: r * 2,
          hp: mat.hp,
          maxHp: mat.hp,
          damaged: false,
        });
      } else if (def.shape === 'polygon') {
        const sides = def.sides ?? 3;
        const r = def.radius ?? def.w / 2;
        body = Matter.Bodies.polygon(def.x, def.y, sides, r, common);
        tag(body, {
          id: def.id,
          kind: def.kind,
          shape: 'polygon',
          w: r * 2,
          h: r * 2,
          sides,
          hp: mat.hp,
          maxHp: mat.hp,
          damaged: false,
        });
      } else {
        body = Matter.Bodies.rectangle(def.x, def.y, def.w, def.h, common);
        tag(body, {
          id: def.id,
          kind: def.kind,
          shape: 'rect',
          w: def.w,
          h: def.h,
          hp: mat.hp,
          maxHp: mat.hp,
          damaged: false,
        });
      }
      Matter.Composite.add(world, body);
      this.bodiesById.set(def.id, body);
      if (def.kind === 'target') this.targetIds.add(body.id);
      if (def.kind === 'jade') this.jadeIds.add(body.id);
    }

    // Add seesaws
    for (const def of level.seesaws ?? []) {
      const group = this.allocGroup();
      const parts: Matter.Body[] = [];
      const main = Matter.Bodies.rectangle(def.x, def.y, def.length, def.thickness, {
        density: 0.0014,
        friction: 0.94,
        frictionStatic: 1.0,
        restitution: 0.02,
        label: 'wood',
        collisionFilter: { group },
      });
      tag(main, {
        id: `${def.id}_main`,
        kind: 'wood',
        shape: 'rect',
        w: def.length,
        h: def.thickness,
        hp: Infinity,
        maxHp: Infinity,
        damaged: false,
      });
      parts.push(main);

      const addLip = (side: 'left' | 'right') => {
        const dir = side === 'left' ? -1 : 1;
        const lip = Matter.Bodies.rectangle(
          def.x + dir * (def.length / 2 - 9),
          def.y - def.thickness / 2 - 9,
          14,
          18,
          {
            density: 0.0014,
            friction: 0.7,
            restitution: 0.02,
            label: 'wood',
            collisionFilter: { group },
          },
        );
        tag(lip, {
          id: `${def.id}_lip_${side}`,
          kind: 'wood',
          shape: 'rect',
          w: 14,
          h: 18,
          hp: Infinity,
          maxHp: Infinity,
          damaged: false,
        });
        parts.push(lip);
      };

      const lipSide = def.lipSide ?? 'right';
      if (lipSide === 'left' || lipSide === 'both') addLip('left');
      if (lipSide === 'right' || lipSide === 'both') addLip('right');

      const body =
        parts.length === 1
          ? parts[0]
          : Matter.Body.create({
              parts,
              friction: 0.94,
              frictionStatic: 1.0,
              restitution: 0.02,
              label: 'wood',
              collisionFilter: { group },
            });
      if (def.angle) Matter.Body.setAngle(body, def.angle);
      Matter.Composite.add(world, body);
      this.bodiesById.set(def.id, body);

      // Pin exactly at the visual fulcrum (def.x, def.y)
      const localOffset = { x: def.x - body.position.x, y: def.y - body.position.y };
      const rotatedOffset = def.angle ? rotateVec(localOffset, def.angle) : localOffset;
      Matter.Composite.add(
        world,
        Matter.Constraint.create({
          bodyA: body,
          pointA: rotatedOffset,
          pointB: { x: def.x, y: def.y },
          length: 0,
          stiffness: 0.95,
          damping: 0.1,
        }),
      );
      this.pivots.push({ x: def.x, y: def.y, kind: 'seesaw' });
    }

    // Add spinners (2-blade or 4-blade windmills)
    for (const def of level.spinners ?? []) {
      const group = this.allocGroup();
      const parts: Matter.Body[] = [];
      const bar1 = Matter.Bodies.rectangle(def.x, def.y, def.armLength, def.thickness, {
        density: 0.00055,
        friction: 0.5,
        frictionAir: 0.002,
        restitution: 0.15,
        label: 'wood',
        collisionFilter: { group },
      });
      tag(bar1, {
        id: `${def.id}_b1`,
        kind: 'wood',
        shape: 'rect',
        w: def.armLength,
        h: def.thickness,
        hp: Infinity,
        maxHp: Infinity,
        damaged: false,
      });
      parts.push(bar1);

      if ((def.blades ?? 4) === 4) {
        const bar2 = Matter.Bodies.rectangle(def.x, def.y, def.thickness, def.armLength, {
          density: 0.00055,
          friction: 0.5,
          frictionAir: 0.002,
          restitution: 0.15,
          label: 'wood',
          collisionFilter: { group },
        });
        tag(bar2, {
          id: `${def.id}_b2`,
          kind: 'wood',
          shape: 'rect',
          w: def.thickness,
          h: def.armLength,
          hp: Infinity,
          maxHp: Infinity,
          damaged: false,
        });
        parts.push(bar2);
      }

      const body =
        parts.length === 1
          ? parts[0]
          : Matter.Body.create({
              parts,
              friction: 0.5,
              frictionAir: 0.002,
              restitution: 0.15,
              label: 'wood',
              collisionFilter: { group },
            });
      if (def.angle) Matter.Body.setAngle(body, def.angle);
      Matter.Composite.add(world, body);
      this.bodiesById.set(def.id, body);
      Matter.Composite.add(
        world,
        Matter.Constraint.create({
          bodyA: body,
          pointA: { x: 0, y: 0 },
          pointB: { x: def.x, y: def.y },
          length: 0,
          stiffness: 0.96,
          damping: 0.04,
        }),
      );
      this.pivots.push({ x: def.x, y: def.y, kind: 'spinner' });
    }

    // Add pendulums
    for (const def of level.pendulums ?? []) {
      const bobX = def.anchorX + Math.sin(def.initialAngle) * def.length;
      const bobY = def.anchorY + Math.cos(def.initialAngle) * def.length;
      const bobKind = def.bobKind ?? 'stone';
      const mat = materialFor(bobKind);
      const bob = Matter.Bodies.circle(bobX, bobY, def.bobRadius, {
        density: mat.density * 1.25,
        friction: 0.4,
        restitution: 0.25,
        frictionAir: 0.004,
        label: bobKind,
        sleepThreshold: 60,
      });
      tag(bob, {
        id: def.id,
        kind: bobKind,
        shape: 'circle',
        w: def.bobRadius * 2,
        h: def.bobRadius * 2,
        hp: Infinity,
        maxHp: Infinity,
        damaged: false,
      });
      Matter.Composite.add(world, bob);
      this.bodiesById.set(def.id, bob);

      const constraint = Matter.Constraint.create({
        pointA: { x: def.anchorX, y: def.anchorY },
        bodyB: bob,
        pointB: { x: 0, y: 0 },
        length: def.length,
        stiffness: 0.98,
        damping: 0.015,
      });
      Matter.Composite.add(world, constraint);
      this.pendulums.push({
        id: def.id,
        anchor: { x: def.anchorX, y: def.anchorY },
        bob,
        constraint,
      });
      this.pivots.push({ x: def.anchorX, y: def.anchorY, kind: 'pendulum' });
    }

    // Add custom pins (e.g. hinged trapdoors)
    for (const pin of level.pins ?? []) {
      const body = this.bodiesById.get(pin.bodyId);
      if (!body) continue;
      const pointA = { x: pin.offsetX ?? 0, y: pin.offsetY ?? 0 };
      Matter.Composite.add(
        world,
        Matter.Constraint.create({
          bodyA: body,
          pointA,
          pointB: { x: pin.x, y: pin.y },
          length: 0,
          stiffness: pin.stiffness ?? 0.95,
          damping: 0.08,
        }),
      );
      this.pivots.push({ x: pin.x, y: pin.y, kind: 'pin' });
    }

    // Add breakable ropes
    for (const rdef of level.ropes ?? []) {
      const body = this.bodiesById.get(rdef.bodyId);
      if (!body) continue;
      const bodyOffset = rdef.bodyOffset ?? { x: 0, y: 0 };
      const worldAttach = {
        x: body.position.x + bodyOffset.x,
        y: body.position.y + bodyOffset.y,
      };
      const dist = rdef.length ?? Math.hypot(worldAttach.x - rdef.anchorX, worldAttach.y - rdef.anchorY);
      const constraint = Matter.Constraint.create({
        pointA: { x: rdef.anchorX, y: rdef.anchorY },
        bodyB: body,
        pointB: bodyOffset,
        length: dist,
        stiffness: 0.92,
        damping: 0.05,
      });
      Matter.Composite.add(world, constraint);
      this.ropes.push({
        id: rdef.id,
        anchor: { x: rdef.anchorX, y: rdef.anchorY },
        body,
        bodyOffset,
        constraint,
        breakable: rdef.breakable ?? true,
        broken: false,
      });
    }
  }

  private settleInitialScene() {
    for (let i = 0; i < 45; i += 1) {
      Matter.Engine.update(this.engine, FIXED_DT);
    }
    for (const body of Matter.Composite.allBodies(this.world)) {
      if (body.isStatic) continue;
      Matter.Body.setVelocity(body, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(body, 0);
    }
  }

  private wakeNearby(x: number, y: number, radius: number) {
    for (const body of Matter.Composite.allBodies(this.world)) {
      if (body.isStatic) continue;
      if (Math.hypot(body.position.x - x, body.position.y - y) <= radius) {
        Matter.Sleeping.set(body, false);
      }
    }
  }

  private wakeAll() {
    for (const body of Matter.Composite.allBodies(this.world)) {
      if (!body.isStatic) Matter.Sleeping.set(body, false);
    }
  }

  private bodyRoot(body: Matter.Body): Matter.Body {
    return body.parent && body.parent !== body ? body.parent : body;
  }

  private bodyKindOf(body: Matter.Body): BodyKind {
    const m = metaOf(body) ?? metaOf(this.bodyRoot(body));
    if (m) return m.kind;
    return (body.label as BodyKind) || 'wood';
  }

  private markTargetCleared(body: Matter.Body, kind: 'smash' | 'out', point: Vec) {
    const root = this.bodyRoot(body);
    if (!this.targetIds.has(root.id) || this.removedTargets.has(root.id)) return;
    this.removedTargets.add(root.id);
    const remaining = this.targetIds.size - this.removedTargets.size;
    if (kind === 'smash') {
      this.events.push({ type: 'target_smash', x: point.x, y: point.y, remaining });
    } else {
      this.events.push({ type: 'target_out', x: point.x, y: point.y, remaining });
    }
    if (remaining <= 0 && this.phase === 'play' && this.thrown) {
      this.phase = 'won';
      const stars = starsForLevel(this.level, this.inkRatio);
      this.events.push({ type: 'win', stars, inkRatio: this.inkRatio });
    }
  }

  private smashTarget(body: Matter.Body, point: Vec) {
    const root = this.bodyRoot(body);
    if (!this.targetIds.has(root.id) || this.removedTargets.has(root.id)) return;
    Matter.Composite.remove(this.world, root);
    this.markTargetCleared(root, 'smash', point);
  }

  private failJade(body: Matter.Body, point: Vec, reason: 'shatter' | 'fall') {
    const root = this.bodyRoot(body);
    if (!this.jadeIds.has(root.id)) return;
    this.jadeIds.delete(root.id);
    if (reason === 'shatter') {
      Matter.Composite.remove(this.world, root);
    }
    this.events.push({ type: 'jade_broken', x: point.x, y: point.y, reason });
    if (this.phase === 'play') {
      this.phase = 'retry';
      this.failReason = 'jade_broken';
      this.events.push({ type: 'fail', reason: 'jade_broken' });
    }
  }

  private shatterGlass(body: Matter.Body, point: Vec) {
    const root = this.bodyRoot(body);
    const meta = metaOf(root);
    if (!meta || meta.kind !== 'glass') return;
    Matter.Composite.remove(this.world, root);
    this.wakeNearby(point.x, point.y, 180);
    this.events.push({ type: 'break_glass', x: point.x, y: point.y });
  }

  private breakWood(body: Matter.Body, point: Vec) {
    const root = this.bodyRoot(body);
    const meta = metaOf(root);
    if (!meta || meta.kind !== 'wood' || !Number.isFinite(meta.hp)) return;
    Matter.Composite.remove(this.world, root);
    this.wakeNearby(point.x, point.y, 160);
    this.events.push({ type: 'break_wood', x: point.x, y: point.y });
  }

  private snapRope(rope: ActiveRope, cutPoint: Vec) {
    if (rope.broken) return;
    rope.broken = true;
    Matter.Composite.remove(this.world, rope.constraint);
    Matter.Sleeping.set(rope.body, false);
    this.wakeNearby(rope.body.position.x, rope.body.position.y, 180);
    this.events.push({ type: 'rope_snap', x: cutPoint.x, y: cutPoint.y });
  }

  private detonateTnt(body: Matter.Body) {
    const root = this.bodyRoot(body);
    if (this.detonatedTnts.has(root.id)) return;
    this.detonatedTnts.add(root.id);
    const center = { x: root.position.x, y: root.position.y };
    Matter.Composite.remove(this.world, root);
    this.applyBlast(center.x, center.y, root.id);
  }

  private applyBlast(cx: number, cy: number, sourceId: number) {
    const blastRadius = 152;
    this.events.push({ type: 'tnt_blast', x: cx, y: cy, radius: blastRadius });
    this.wakeNearby(cx, cy, blastRadius * 1.9);

    // Snap ropes within blast radius
    for (const rope of this.ropes) {
      if (rope.broken) continue;
      const attach = this.ropeAttachPoint(rope);
      const { dist, closest } = pointToSegmentDist({ x: cx, y: cy }, rope.anchor, attach);
      if (dist < 120) this.snapRope(rope, closest);
    }

    const bodies = [...Matter.Composite.allBodies(this.world)];
    for (const body of bodies) {
      if (body.id === sourceId) continue;
      const dx = body.position.x - cx;
      const dy = body.position.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > blastRadius) continue;

      const kind = this.bodyKindOf(body);
      const falloff = Math.max(0.18, 1 - dist / blastRadius);

      if (kind === 'tnt' && !this.detonatedTnts.has(body.id)) {
        this.detonatedTnts.add(body.id);
        const pos = { x: body.position.x, y: body.position.y };
        Matter.Composite.remove(this.world, body);
        this.pendingBlasts.push({ x: pos.x, y: pos.y, delayMs: 95, sourceId: body.id });
        continue;
      }

      if (kind === 'glass' && dist < 140) {
        this.shatterGlass(body, { x: body.position.x, y: body.position.y });
        continue;
      }
      if (kind === 'target' && dist < 125) {
        this.smashTarget(body, { x: body.position.x, y: body.position.y });
        continue;
      }
      if (kind === 'jade' && dist < 118) {
        this.failJade(body, { x: body.position.x, y: body.position.y }, 'shatter');
        continue;
      }
      if (kind === 'wood' && dist < 102) {
        const meta = metaOf(body);
        if (meta && Number.isFinite(meta.hp)) {
          this.breakWood(body, { x: body.position.x, y: body.position.y });
          continue;
        }
      }

      if (!body.isStatic) {
        const nx = dist > 1 ? dx / dist : 0;
        const ny = dist > 1 ? dy / dist : -1;
        const speedBoost = (14.5 * falloff) / Math.max(0.65, Math.sqrt(body.mass / 3.5));
        Matter.Sleeping.set(body, false);
        Matter.Body.setVelocity(body, {
          x: body.velocity.x + nx * speedBoost,
          y: body.velocity.y + ny * speedBoost - 2.4 * falloff,
        });
        Matter.Body.setAngularVelocity(body, body.angularVelocity + (nx >= 0 ? 1 : -1) * 0.14 * falloff);
      }
    }
  }

  private handleCollision = (event: Matter.IEventCollision<Matter.Engine>) => {
    if (this.settling) return;

    for (const pair of event.pairs) {
      const rootA = this.bodyRoot(pair.bodyA);
      const rootB = this.bodyRoot(pair.bodyB);
      const rel = Math.hypot(
        rootA.velocity.x - rootB.velocity.x,
        rootA.velocity.y - rootB.velocity.y,
      );
      if (rel < 1.35) continue;

      this.collisions += 1;
      const support = pair.collision.supports[0];
      const point = support
        ? { x: support.x, y: support.y }
        : {
            x: (rootA.position.x + rootB.position.x) / 2,
            y: (rootA.position.y + rootB.position.y) / 2,
          };

      const kindA = this.bodyKindOf(pair.bodyA);
      const kindB = this.bodyKindOf(pair.bodyB);

      if (rel > 2.0) {
        this.events.push({ type: 'hit', x: point.x, y: point.y, force: rel, kindA, kindB });
      }

      // Bumper bounce amplification
      if (kindA === 'bumper' || kindB === 'bumper') {
        const bumperBody = kindA === 'bumper' ? rootA : rootB;
        const otherBody = kindA === 'bumper' ? rootB : rootA;
        if (!otherBody.isStatic) {
          const bumperMeta = metaOf(bumperBody);
          if (bumperMeta) bumperMeta.bumperFlash = 220;
          // Outward normal pointing from bumper to otherBody
          const rawN = pair.collision.normal;
          const sign = kindA === 'bumper' ? -1 : 1;
          let nx = rawN.x * sign;
          let ny = rawN.y * sign;
          // Fallback if normal points opposite to center-to-center vector
          const toOtherX = otherBody.position.x - bumperBody.position.x;
          const toOtherY = otherBody.position.y - bumperBody.position.y;
          if (nx * toOtherX + ny * toOtherY < 0) {
            nx = -nx;
            ny = -ny;
          }
          const len = Math.hypot(nx, ny) || 1;
          nx /= len;
          ny /= len;

          const vn = otherBody.velocity.x * nx + otherBody.velocity.y * ny;
          const tx = -ny;
          const ty = nx;
          const vt = otherBody.velocity.x * tx + otherBody.velocity.y * ty;
          const launchN = Math.min(18.5, Math.max(10.8, Math.abs(vn) * 1.18 + 3.2));
          Matter.Sleeping.set(otherBody, false);
          Matter.Body.setVelocity(otherBody, {
            x: nx * launchN + tx * vt * 0.92,
            y: ny * launchN + ty * vt * 0.92,
          });
          this.events.push({ type: 'bumper', x: point.x, y: point.y, force: launchN });
        }
      }

      // Check both bodies for material responses
      const pairs: [Matter.Body, BodyKind, Matter.Body, BodyKind][] = [
        [rootA, kindA, rootB, kindB],
        [rootB, kindB, rootA, kindA],
      ];

      for (const [body, kind, , otherKind] of pairs) {
        if (kind === 'glass') {
          if (rel > 3.6 || (otherKind === 'ink' && rel > 2.8) || (otherKind === 'stone' && rel > 2.8)) {
            this.shatterGlass(body, point);
          } else if (rel > 2.0) {
            const m = metaOf(body);
            if (m && !m.damaged) {
              m.damaged = true;
              this.events.push({ type: 'crack', x: point.x, y: point.y, kind: 'glass' });
            }
          }
        } else if (kind === 'tnt') {
          if (rel > 4.2 || (otherKind === 'ink' && rel > 3.0) || (otherKind === 'stone' && rel > 3.2)) {
            this.detonateTnt(body);
          }
        } else if (kind === 'target') {
          const hard =
            rel > 9.0 ||
            (otherKind === 'ink' && rel > 5.8) ||
            (otherKind === 'stone' && rel > 6.5);
          if (hard) this.smashTarget(body, point);
        } else if (kind === 'jade') {
          const hard =
            rel > 7.0 ||
            (otherKind === 'ink' && rel > 5.2) ||
            (otherKind === 'stone' && rel > 5.8);
          if (hard) this.failJade(body, point, 'shatter');
        } else if (kind === 'wood') {
          const m = metaOf(body);
          if (m && Number.isFinite(m.hp)) {
            if (rel > 12.5 || (otherKind === 'stone' && rel > 9.8)) {
              this.breakWood(body, point);
            } else if (rel > 7.5 && !m.damaged) {
              m.damaged = true;
              m.hp = 1;
              this.events.push({ type: 'crack', x: point.x, y: point.y, kind: 'wood' });
            }
          }
        }
      }
    }
  };

  ropeAttachPoint(rope: ActiveRope): Vec {
    const rotated = rotateVec(rope.bodyOffset, rope.body.angle);
    return {
      x: rope.body.position.x + rotated.x,
      y: rope.body.position.y + rotated.y,
    };
  }

  private checkRopeCuts() {
    if (!this.thrown || this.ropes.length === 0) return;
    const allBodies = Matter.Composite.allBodies(this.world);
    const cutters = allBodies.filter((b) => {
      if (b.isStatic) return false;
      const kind = this.bodyKindOf(b);
      return (kind === 'ink' || kind === 'stone') && b.speed > 1.7;
    });
    if (cutters.length === 0) return;

    for (const rope of this.ropes) {
      if (rope.broken || !rope.breakable) continue;
      const attach = this.ropeAttachPoint(rope);
      for (const cutter of cutters) {
        if (cutter.id === rope.body.id) continue;
        const parts = cutter.parts.length > 1 ? cutter.parts.slice(1) : [cutter];
        let cutPoint: Vec | null = null;
        for (const part of parts) {
          const { dist, closest } = pointToSegmentDist(part.position, rope.anchor, attach);
          if (dist <= STROKE * 0.82) {
            cutPoint = closest;
            break;
          }
        }
        if (cutPoint) {
          this.snapRope(rope, cutPoint);
          break;
        }
      }
    }
  }

  private reapOutOfBounds() {
    const all = [...Matter.Composite.allBodies(this.world)];
    for (const body of all) {
      if (body.isStatic) continue;
      const off =
        body.position.y > WORLD.height + 65 ||
        body.position.x < -115 ||
        body.position.x > WORLD.width + 115;
      if (!off) continue;

      const kind = this.bodyKindOf(body);
      const pos = { x: body.position.x, y: body.position.y };
      if (kind === 'target') {
        this.markTargetCleared(body, 'out', pos);
      } else if (kind === 'jade') {
        this.failJade(body, pos, 'fall');
      }
      Matter.Composite.remove(this.world, body);
    }
  }

  lastFittedShape: FittedShape | null = null;

  private solidDensityFor(area: number): number {
    return INK_DENSITY * Math.min(1.15, Math.max(0.45, 2600 / Math.max(900, area)));
  }

  private buildBodyFromFitted(fitted: FittedShape): Matter.Body | null {
    const group = this.allocGroup();

    if (fitted.kind === 'circle') {
      const area = Math.PI * fitted.radius * fitted.radius;
      const body = Matter.Bodies.circle(fitted.cx, fitted.cy, fitted.radius, {
        density: this.solidDensityFor(area),
        friction: 0.42,
        frictionStatic: 0.5,
        restitution: 0.14,
        label: 'ink',
        collisionFilter: { group },
      });
      tag(body, {
        id: 'ink_circle',
        kind: 'ink',
        shape: 'circle',
        w: fitted.radius * 2,
        h: fitted.radius * 2,
        hp: Infinity,
        maxHp: Infinity,
        damaged: false,
      });
      return body;
    }

    if (fitted.kind === 'rect') {
      const area = fitted.w * fitted.h;
      const body = Matter.Bodies.rectangle(fitted.cx, fitted.cy, fitted.w, fitted.h, {
        angle: fitted.angle,
        density: this.solidDensityFor(area),
        friction: 0.68,
        frictionStatic: 0.82,
        restitution: 0.06,
        label: 'ink',
        collisionFilter: { group },
      });
      tag(body, {
        id: 'ink_rect',
        kind: 'ink',
        shape: 'rect',
        w: fitted.w,
        h: fitted.h,
        hp: Infinity,
        maxHp: Infinity,
        damaged: false,
      });
      return body;
    }

    if (fitted.kind === 'line') {
      const len = fitted.length + STROKE * 0.45;
      const body = Matter.Bodies.rectangle(fitted.cx, fitted.cy, len, STROKE, {
        angle: fitted.angle,
        density: INK_DENSITY,
        friction: 0.72,
        frictionStatic: 0.85,
        restitution: 0.05,
        label: 'ink',
        collisionFilter: { group },
      });
      tag(body, {
        id: 'ink_line',
        kind: 'ink',
        shape: 'rect',
        w: len,
        h: STROKE,
        hp: Infinity,
        maxHp: Infinity,
        damaged: false,
      });
      return body;
    }

    if (fitted.kind === 'triangle' || fitted.kind === 'polygon') {
      const area = polygonArea(fitted.vertices);
      const body = Matter.Bodies.fromVertices(
        fitted.cx,
        fitted.cy,
        [fitted.vertices.map((v) => ({ x: v.x, y: v.y }))],
        {
          density: this.solidDensityFor(area),
          friction: 0.66,
          frictionStatic: 0.8,
          restitution: 0.06,
          label: 'ink',
          collisionFilter: { group },
        },
      );
      if (body) {
        const meta: BodyMeta = {
          id: `ink_${fitted.kind}`,
          kind: 'ink',
          shape: 'polygon',
          w: body.bounds.max.x - body.bounds.min.x,
          h: body.bounds.max.y - body.bounds.min.y,
          sides: fitted.vertices.length,
          hp: Infinity,
          maxHp: Infinity,
          damaged: false,
        };
        tag(body, meta);
        body.parts.forEach((p, idx) => {
          if (idx > 0) tag(p, meta);
        });
        return body;
      }
    }

    // Open curved / hooked / bridge stroke (or fallback)
    const pts = fitted.kind === 'stroke' ? fitted.points : [];
    const sampled = pts.length >= 2 ? pts : [];
    if (sampled.length < 2) return null;

    const parts: Matter.Body[] = [];
    for (let i = 1; i < sampled.length; i += 1) {
      const a = sampled[i - 1];
      const b = sampled[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 3.5) continue;
      const seg = Matter.Bodies.rectangle(
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        segLen + STROKE * 0.48,
        STROKE,
        {
          angle: Math.atan2(dy, dx),
          density: INK_DENSITY,
          friction: 0.72,
          frictionStatic: 0.85,
          restitution: 0.05,
          label: 'ink',
          collisionFilter: { group },
        },
      );
      tag(seg, {
        id: `ink_${i}`,
        kind: 'ink',
        shape: 'rect',
        w: segLen + STROKE * 0.48,
        h: STROKE,
        hp: Infinity,
        maxHp: Infinity,
        damaged: false,
      });
      parts.push(seg);
    }

    if (parts.length === 0) return null;
    if (parts.length === 1) return parts[0];
    return Matter.Body.create({
      parts,
      friction: 0.72,
      frictionStatic: 0.85,
      restitution: 0.05,
      label: 'ink',
      collisionFilter: { group },
    });
  }

  dropStroke(points: Vec[]): Matter.Body | null {
    if (this.thrown || this.phase !== 'play') return null;
    const clamped = points.map(clampDraw);
    const len = pathLength(clamped);
    if (len < 16) return null;

    // Trim stroke if it exceeds level ink budget
    let remaining = this.level.ink;
    const trimmed: Vec[] = [clamped[0]];
    for (let i = 1; i < clamped.length && remaining > 0; i += 1) {
      const a = trimmed[trimmed.length - 1];
      const b = clamped[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 0.5) continue;
      if (d > remaining) {
        const t = remaining / d;
        trimmed.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        remaining = 0;
      } else {
        trimmed.push(b);
        remaining -= d;
      }
    }

    const fitted = fitStrokeShape(trimmed);
    if (!fitted) return null;

    const body = this.buildBodyFromFitted(fitted);
    if (!body) return null;

    this.lastFittedShape = fitted;
    this.inkLeft = Math.max(0, remaining);
    this.inkRatio = this.inkLeft / this.level.ink;
    this.thrown = true;
    this.stillForMs = 0;

    Matter.Composite.add(this.world, body);
    this.wakeAll();
    return body;
  }

  sceneStill(): boolean {
    const all = Matter.Composite.allBodies(this.world);
    return all.every(
      (body) => body.isStatic || body.isSleeping || (body.speed < 0.4 && body.angularSpeed < 0.045),
    );
  }

  targetsRemaining(): number {
    return Math.max(0, this.targetIds.size - this.removedTargets.size);
  }

  jadesRemaining(): number {
    return this.jadeIds.size;
  }

  inkBodyCount(): number {
    return Matter.Composite.allBodies(this.world).filter((b) => b.label === 'ink').length;
  }

  maxBodySpeed(): number {
    return Matter.Composite.allBodies(this.world).reduce(
      (max, body) => (body.isStatic ? max : Math.max(max, body.speed)),
      0,
    );
  }

  step(dtMs: number = FIXED_DT): PhysicsEvent[] {
    this.elapsedMs += dtMs;

    // Decay bumper flash visual timers
    for (const body of Matter.Composite.allBodies(this.world)) {
      const m = metaOf(body);
      if (m && m.bumperFlash && m.bumperFlash > 0) {
        m.bumperFlash = Math.max(0, m.bumperFlash - dtMs);
      }
    }

    // Process staggered chain TNT blasts
    for (let i = this.pendingBlasts.length - 1; i >= 0; i -= 1) {
      this.pendingBlasts[i].delayMs -= dtMs;
      if (this.pendingBlasts[i].delayMs <= 0) {
        const b = this.pendingBlasts.splice(i, 1)[0];
        this.applyBlast(b.x, b.y, b.sourceId);
      }
    }

    Matter.Engine.update(this.engine, dtMs);
    this.checkRopeCuts();
    this.reapOutOfBounds();

    if (this.thrown && this.phase === 'play') {
      if (this.sceneStill() && this.pendingBlasts.length === 0) {
        this.stillForMs += dtMs;
      } else {
        this.stillForMs = 0;
      }
      if (this.stillForMs >= 2600) {
        this.phase = 'retry';
        this.failReason = 'still';
        this.events.push({ type: 'fail', reason: 'still' });
      }
    }

    const flushed = this.events;
    this.events = [];
    return flushed;
  }

  destroy() {
    Matter.Events.off(this.engine, 'collisionStart', this.handleCollision);
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
