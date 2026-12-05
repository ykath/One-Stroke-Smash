import Matter from 'matter-js';
import { Sfx } from './audio';
import { starsFor } from './levels';
import { layoutOf, renderScene } from './render';
import {
  DRAW,
  INK_DENSITY,
  STROKE,
  WORLD,
  type BlockDef,
  type ImpactFlash,
  type LevelDef,
  type Particle,
  type Vec,
} from './types';
import type { SmashPhase, SmashSnapshot } from '../vite-env';

type Meta = {
  kind: 'wood' | 'stone' | 'target' | 'platform' | 'ink';
  shape: 'rect' | 'circle';
  w: number;
  h: number;
};

const COLORS = ['#C6A88A', '#E7D3BE', '#8F9C9E', '#C6453C', '#E7B2A4', '#243036'];

function tag(body: Matter.Body, meta: Meta) {
  (body.plugin as { game?: Meta }).game = meta;
}

function material(kind: BlockDef['kind']) {
  if (kind === 'stone') return { density: 0.0036, friction: 0.96, restitution: 0 };
  if (kind === 'target') return { density: 0.0014, friction: 0.45, restitution: 0.35 };
  if (kind === 'platform') return { density: 0.02, friction: 0.98, restitution: 0 };
  return { density: 0.0017, friction: 0.78, restitution: 0.04 };
}

function addBlock(world: Matter.World, def: BlockDef) {
  const mat = material(def.kind);
  const common: Matter.IBodyDefinition = {
    isStatic: Boolean(def.static || def.kind === 'platform'),
    angle: def.angle ?? 0,
    density: mat.density,
    friction: mat.friction,
    frictionStatic: 0.9,
    restitution: mat.restitution,
    label: def.kind,
    sleepThreshold: 45,
  };
  let body: Matter.Body;
  if (def.shape === 'circle') {
    const radius = def.radius ?? def.w / 2;
    body = Matter.Bodies.circle(def.x, def.y, radius, common);
    tag(body, { kind: def.kind, shape: 'circle', w: radius * 2, h: radius * 2 });
  } else {
    body = Matter.Bodies.rectangle(def.x, def.y, def.w, def.h, common);
    tag(body, { kind: def.kind, shape: 'rect', w: def.w, h: def.h });
  }
  Matter.Composite.add(world, body);
  return body;
}

let inkGroup = -20;

function makeSeesaw(def: LevelDef['seesaw']): Matter.Body | null {
  if (!def) return null;
  const { x, y, length, thickness } = def;
  const group = inkGroup;
  inkGroup -= 1;
  const main = Matter.Bodies.rectangle(x, y, length, thickness, {
    density: 0.00135,
    friction: 0.98,
    frictionStatic: 1.1,
    restitution: 0.02,
    label: 'wood',
    collisionFilter: { group },
  });
  tag(main, { kind: 'wood', shape: 'rect', w: length, h: thickness });
  const lip = Matter.Bodies.rectangle(x + length / 2 - 12, y - thickness / 2 - 10, 16, 22, {
    density: 0.00135,
    friction: 0.7,
    restitution: 0.02,
    label: 'wood',
    collisionFilter: { group },
  });
  tag(lip, { kind: 'wood', shape: 'rect', w: 16, h: 22 });
  const body = Matter.Body.create({
    parts: [main, lip],
    friction: 0.98,
    frictionStatic: 1.1,
    restitution: 0.02,
    label: 'wood',
    collisionFilter: { group },
  });
  return body;
}

function inDrawZone(p: Vec) {
  return p.x >= DRAW.x && p.x <= DRAW.x + DRAW.w && p.y >= DRAW.y && p.y <= DRAW.y + DRAW.h;
}

function clampDraw(p: Vec): Vec {
  return {
    x: Math.min(DRAW.x + DRAW.w, Math.max(DRAW.x, p.x)),
    y: Math.min(DRAW.y + DRAW.h, Math.max(DRAW.y, p.y)),
  };
}

function resample(points: Vec[], spacing: number): Vec[] {
  if (points.length === 0) return [];
  const out: Vec[] = [{ ...points[0] }];
  let prev = points[0];
  for (let i = 1; i < points.length; i += 1) {
    let cursor = prev;
    let dx = points[i].x - cursor.x;
    let dy = points[i].y - cursor.y;
    let dist = Math.hypot(dx, dy);
    while (dist > spacing) {
      const t = spacing / dist;
      cursor = { x: cursor.x + dx * t, y: cursor.y + dy * t };
      out.push(cursor);
      dx = points[i].x - cursor.x;
      dy = points[i].y - cursor.y;
      dist = Math.hypot(dx, dy);
    }
    prev = points[i];
  }
  const last = points[points.length - 1];
  const end = out[out.length - 1];
  if (Math.hypot(last.x - end.x, last.y - end.y) > 1) out.push({ ...last });
  return out;
}

function strokeToBody(points: Vec[]): Matter.Body | null {
  const sampled = resample(points, 16);
  if (sampled.length < 2) return null;
  const group = inkGroup;
  inkGroup -= 1;
  const parts: Matter.Body[] = [];
  for (let i = 1; i < sampled.length; i += 1) {
    const a = sampled[i - 1];
    const b = sampled[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 4) continue;
    const rect = Matter.Bodies.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, len + STROKE * 0.45, STROKE, {
      angle: Math.atan2(dy, dx),
      density: INK_DENSITY,
      friction: 0.72,
      frictionStatic: 0.85,
      restitution: 0.05,
      label: 'ink',
      collisionFilter: { group },
    });
    tag(rect, { kind: 'ink', shape: 'rect', w: len + STROKE * 0.45, h: STROKE });
    parts.push(rect);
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

function burst(particles: Particle[], x: number, y: number, force: number, tint?: string) {
  const count = Math.min(16, 6 + Math.floor(force));
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * (1.6 + force * 0.25);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.2,
      life: 380 + Math.random() * 240,
      max: 520,
      size: 3 + Math.random() * 4,
      color: tint ?? COLORS[i % COLORS.length],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
    });
  }
}

export type Session = {
  destroy: () => void;
  snapshot: () => SmashSnapshot;
  clientFromWorld: (x: number, y: number) => { x: number; y: number };
};

export function createSession(
  canvas: HTMLCanvasElement,
  level: LevelDef,
  muted: () => boolean,
  hooks: {
    onInk: (ratio: number) => void;
    onWin: (stars: number) => void;
    onGiveUp: () => void;
  },
): Session {
  const engine = Matter.Engine.create();
  engine.enableSleeping = true;
  engine.positionIterations = 14;
  engine.velocityIterations = 8;
  engine.constraintIterations = 4;
  engine.gravity.y = 1.12;
  const world = engine.world;

  const wall = (x: number, y: number, w: number, h: number) =>
    Matter.Bodies.rectangle(x, y, w, h, {
      isStatic: true,
      friction: 0.8,
      label: 'wall',
    });
  Matter.Composite.add(world, [
    wall(-30, WORLD.height / 2, 60, WORLD.height + 400),
    wall(WORLD.width + 30, WORLD.height / 2, 60, WORLD.height + 400),
  ]);

  const bodies = new Map<string, Matter.Body>();
  level.blocks.forEach((def) => {
    bodies.set(def.id, addBlock(world, def));
  });

  const seesaw = makeSeesaw(level.seesaw);
  if (seesaw && level.seesaw) {
    Matter.Composite.add(world, seesaw);
    bodies.set(level.seesaw.id, seesaw);
    const pinAt = { x: seesaw.position.x, y: seesaw.position.y };
    Matter.Composite.add(
      world,
      Matter.Constraint.create({
        bodyA: seesaw,
        pointA: { x: 0, y: 0 },
        pointB: pinAt,
        length: 0,
        stiffness: 0.92,
        damping: 0.18,
      }),
    );
  }

  level.pins.forEach((pin) => {
    const body = bodies.get(pin.bodyId);
    if (!body) return;
    Matter.Composite.add(
      world,
      Matter.Constraint.create({
        bodyA: body,
        pointA: { x: 0, y: 0 },
        pointB: { x: pin.x, y: pin.y },
        length: 0,
        stiffness: 0.9,
        damping: 0.16,
      }),
    );
  });

  const targetIds = new Set<number>();
  Matter.Composite.allBodies(world).forEach((body) => {
    if (body.label === 'target') targetIds.add(body.id);
  });

  for (let i = 0; i < 40; i += 1) Matter.Engine.update(engine, 16);
  Matter.Composite.allBodies(world).forEach((body) => {
    if (body.isStatic) return;
    Matter.Body.setVelocity(body, { x: 0, y: 0 });
    Matter.Body.setAngularVelocity(body, 0);
  });

  const audio = new Sfx(muted);
  const particles: Particle[] = [];
  const flashes: ImpactFlash[] = [];
  let stroke: Vec[] | null = null;
  let inkLeft = level.ink;
  let drawing = false;
  let thrown = false;
  let inkRatio = 1;
  let stillFor = 0;
  let phase: SmashPhase = 'play';
  let collisions = 0;
  let shake = 0;
  let shakeX = 0;
  let shakeY = 0;
  let won = false;
  let giveUpSent = false;
  let raf = 0;
  let last = performance.now();
  let alive = true;
  const removedTargets = new Set<number>();

  const snapshot = (): SmashSnapshot => ({
    level: level.index,
    targetsLeft: targetIds.size - removedTargets.size,
    inkBodies: Matter.Composite.allBodies(world).filter((body) => body.label === 'ink').length,
    collisions,
    phase,
    drawing,
    ink: inkLeft / level.ink,
    idleMs: Math.round(stillFor),
    maxSpeed: Matter.Composite.allBodies(world).reduce(
      (max, body) => (body.isStatic ? max : Math.max(max, body.speed)),
      0,
    ),
  });

  const finishWin = () => {
    if (won || !thrown) return;
    won = true;
    phase = 'won';
    audio.win();
    window.setTimeout(() => {
      if (alive) hooks.onWin(starsFor(inkRatio));
    }, 420);
  };

  const markTarget = (body: Matter.Body) => {
    const id = body.parent?.label === 'target' ? body.parent.id : body.id;
    if (!targetIds.has(id) || removedTargets.has(id)) return;
    removedTargets.add(id);
    if (removedTargets.size >= targetIds.size) finishWin();
  };

  const smashTarget = (body: Matter.Body, point: Vec) => {
    const parent = body.label === 'target' ? body : body.parent;
    if (!parent || parent.label !== 'target' || removedTargets.has(parent.id)) return;
    burst(particles, point.x, point.y, 8, '#C6453C');
    flashes.push({ x: point.x, y: point.y, life: 180, max: 180 });
    audio.shatter();
    shake = Math.min(12, shake + 7);
    Matter.Composite.remove(world, parent);
    markTarget(parent);
  };

  const onCollision = (event: Matter.IEventCollision<Matter.Engine>) => {
    event.pairs.forEach((pair) => {
      const rel = Math.hypot(
        pair.bodyA.velocity.x - pair.bodyB.velocity.x,
        pair.bodyA.velocity.y - pair.bodyB.velocity.y,
      );
      if (rel < 1.6) return;
      collisions += 1;
      const support = pair.collision.supports[0];
      const point = support
        ? { x: support.x, y: support.y }
        : {
            x: (pair.bodyA.position.x + pair.bodyB.position.x) / 2,
            y: (pair.bodyA.position.y + pair.bodyB.position.y) / 2,
          };
      if (rel > 2.4) {
        burst(particles, point.x, point.y, rel);
        flashes.push({ x: point.x, y: point.y, life: 140, max: 140 });
        audio.hit(rel);
        shake = Math.min(11, shake + rel * 0.42);
      }
      [pair.bodyA, pair.bodyB].forEach((body, index) => {
        const other = index === 0 ? pair.bodyB : pair.bodyA;
        const isTarget = body.label === 'target' || body.parent?.label === 'target';
        const otherLabel = other.label || other.parent?.label;
        if (!isTarget) return;
        const hard =
          rel > 10 ||
          (otherLabel === 'ink' && rel > 6.5) ||
          (otherLabel === 'stone' && rel > 7.5);
        if (hard) smashTarget(body, point);
      });
    });
  };

  Matter.Events.on(engine, 'collisionStart', onCollision);

  const reap = () => {
    const all = Matter.Composite.allBodies(world);
    all.forEach((body) => {
      if (body.isStatic || body.label === 'wall') return;
      const off =
        body.position.y > WORLD.height + 70 ||
        body.position.x < -140 ||
        body.position.x > WORLD.width + 140;
      if (!off) return;
      if (body.label === 'target') markTarget(body);
      Matter.Composite.remove(world, body);
    });
  };

  const sceneStill = () => {
    const all = Matter.Composite.allBodies(world);
    return all.every((body) => body.isStatic || body.isSleeping || (body.speed < 0.42 && body.angularSpeed < 0.05));
  };

  const pointerPoint = (event: PointerEvent): Vec | null => {
    const rect = canvas.getBoundingClientRect();
    const layout = layoutOf(rect.width, rect.height);
    if (layout.scale <= 0) return null;
    return {
      x: (event.clientX - rect.left - layout.offsetX) / layout.scale,
      y: (event.clientY - rect.top - layout.offsetY) / layout.scale,
    };
  };

  const onDown = (event: PointerEvent) => {
    if (phase !== 'play' || thrown || drawing) return;
    const point = pointerPoint(event);
    if (!point || !inDrawZone(point)) return;
    audio.unlock();
    drawing = true;
    stroke = [point];
    inkLeft = level.ink;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // 某些触摸序列没有可捕获的指针，绘制仍然继续。
    }
  };

  const onMove = (event: PointerEvent) => {
    if (!drawing || !stroke) return;
    const raw = pointerPoint(event);
    if (!raw) return;
    const point = clampDraw(raw);
    const lastPoint = stroke[stroke.length - 1];
    const dist = Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y);
    if (dist < 2.5 || inkLeft <= 0) return;
    if (dist > inkLeft) {
      const t = inkLeft / dist;
      stroke.push({
        x: lastPoint.x + (point.x - lastPoint.x) * t,
        y: lastPoint.y + (point.y - lastPoint.y) * t,
      });
      inkLeft = 0;
    } else {
      stroke.push(point);
      inkLeft -= dist;
    }
    hooks.onInk(inkLeft / level.ink);
  };

  const onUp = () => {
    if (!drawing || !stroke) return;
    drawing = false;
    const path = stroke;
    let length = 0;
    for (let i = 1; i < path.length; i += 1) {
      length += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    }
    if (length < 18) {
      stroke = null;
      inkLeft = level.ink;
      hooks.onInk(1);
      return;
    }
    const body = strokeToBody(path);
    stroke = null;
    if (!body) {
      inkLeft = level.ink;
      hooks.onInk(1);
      return;
    }
    Matter.Composite.add(world, body);
    thrown = true;
    inkRatio = inkLeft / level.ink;
    stillFor = 0;
    if (removedTargets.size >= targetIds.size) finishWin();
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  const frame = (now: number) => {
    if (!alive) return;
    const dt = Math.min(32, now - last);
    last = now;
    Matter.Engine.update(engine, dt);
    reap();

    if (thrown && phase === 'play') {
      if (sceneStill()) stillFor += dt;
      else stillFor = 0;
      if (stillFor > 3000 && !giveUpSent && !won) {
        giveUpSent = true;
        phase = 'retry';
        hooks.onGiveUp();
      }
    }

    shake *= Math.exp(-dt / 110);
    shakeX = (Math.random() - 0.5) * shake;
    shakeY = (Math.random() - 0.5) * shake;

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.vy += 0.045 * dt;
      p.x += p.vx * dt * 0.06;
      p.y += p.vy * dt * 0.06;
      p.rot += p.vr;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = flashes.length - 1; i >= 0; i -= 1) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }

    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelW = Math.max(1, Math.floor(cssW * dpr));
    const pixelH = Math.max(1, Math.floor(cssH * dpr));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    const ctx = canvas.getContext('2d');
    if (ctx && cssW > 0 && cssH > 0) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderScene(ctx, cssW, cssH, world, {
        level,
        stroke: drawing ? stroke : null,
        particles,
        flashes,
        shakeX,
        shakeY,
        drawing,
        showHint: !drawing && !thrown,
        time: now,
      });
    }
    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);
  hooks.onInk(1);

  return {
    snapshot,
    clientFromWorld(x: number, y: number) {
      const rect = canvas.getBoundingClientRect();
      const layout = layoutOf(rect.width, rect.height);
      return {
        x: rect.left + layout.offsetX + x * layout.scale,
        y: rect.top + layout.offsetY + y * layout.scale,
      };
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      Matter.Events.off(engine, 'collisionStart', onCollision);
      Matter.World.clear(world, false);
      Matter.Engine.clear(engine);
      audio.dispose();
    },
  };
}
