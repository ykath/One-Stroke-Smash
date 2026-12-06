import { SoundEngine } from './audio';
import { clampDraw, inDrawZone, PhysicsSim, type PhysicsEvent } from './physics';
import { layoutOf, renderScene } from './render';
import {
  FIXED_DT,
  PALETTE,
  type FailReason,
  type FloatingStamp,
  type HintTier,
  type ImpactFlash,
  type LevelDef,
  type Particle,
  type Vec,
} from './types';
import { triggerHaptic } from '../platform/ios';
import type { SmashSnapshot } from '../vite-env';

const DEBRIS_COLORS: Record<string, string[]> = {
  wood: [PALETTE.wood, PALETTE.woodLight, PALETTE.woodDark],
  stone: [PALETTE.stone, PALETTE.stoneLight, PALETTE.stoneDark],
  glass: ['#CBEAEB', '#8DC4C8', '#FFFFFF'],
  ice: ['#E4F5FC', '#A5D6EC', '#FFFFFF'],
  target: [PALETTE.target, PALETTE.targetLight, '#F6D698'],
  jade: [PALETTE.jade, PALETTE.jadeLight, '#E4FBF2'],
  tnt: ['#FF9E3D', '#E84A32', '#FFE07A', '#3B2C26'],
  rope: [PALETTE.rope, PALETTE.ropeDark, '#D8BC98'],
  ink: [PALETTE.ink, PALETTE.inkMid, '#465A64'],
};

function spawnBurst(
  particles: Particle[],
  x: number,
  y: number,
  count: number,
  speedScale: number,
  paletteKey: keyof typeof DEBRIS_COLORS,
  shape: Particle['shape'] = 'rect',
) {
  const palette = DEBRIS_COLORS[paletteKey] ?? DEBRIS_COLORS.wood;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (1.1 + Math.random() * 2.4) * speedScale;
    const maxLife = 360 + Math.random() * 260;
    const size = shape === 'shard' ? 5 + Math.random() * 5 : 3 + Math.random() * 4.5;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.1,
      life: maxLife,
      max: maxLife,
      size,
      w: shape === 'rect' ? size * (1.2 + Math.random() * 0.9) : undefined,
      h: shape === 'rect' ? size * (0.45 + Math.random() * 0.45) : undefined,
      color: palette[i % palette.length],
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.28,
      shape,
    });
  }
}

export type SessionOptions = {
  level: LevelDef;
  audio: SoundEngine;
  getPaused: () => boolean;
  getReducedMotion: () => boolean;
  getHintTier: () => HintTier;
  onInk: (ratio: number) => void;
  onThrown: () => void;
  onWin: (stars: 1 | 2 | 3, inkRatio: number) => void;
  onFail: (reason: FailReason) => void;
};

export type Session = {
  destroy: () => void;
  snapshot: () => SmashSnapshot;
  clientFromWorld: (x: number, y: number) => { x: number; y: number };
};

export function createSession(canvas: HTMLCanvasElement, opts: SessionOptions): Session {
  const { level, audio } = opts;
  const sim = new PhysicsSim(level);

  const particles: Particle[] = [];
  const flashes: ImpactFlash[] = [];
  const stamps: FloatingStamp[] = [];

  let stroke: Vec[] | null = null;
  let drawInkLeft = level.ink;
  let drawing = false;
  let crossedStar3 = false;
  let crossedStar2 = false;

  let accumulator = 0;
  let hitStopMs = 0;
  let slowMoMs = 0;
  let shake = 0;
  let shakeX = 0;
  let shakeY = 0;
  let raf = 0;
  let lastNow = performance.now();
  let alive = true;
  let winScheduled = false;
  let failSent = false;

  const reduced = () => opts.getReducedMotion();

  const addShake = (amount: number) => {
    if (reduced()) return;
    shake = Math.min(14, shake + amount);
  };

  const addHitStop = (ms: number) => {
    if (reduced()) return;
    hitStopMs = Math.max(hitStopMs, ms);
  };

  const handleEvents = (events: PhysicsEvent[]) => {
    for (const ev of events) {
      switch (ev.type) {
        case 'hit': {
          audio.hit(ev.force, ev.kindA, ev.kindB);
          if (ev.force > 3.2) {
            const key =
              ev.kindA === 'glass' || ev.kindB === 'glass'
                ? 'glass'
                : ev.kindA === 'stone' || ev.kindB === 'stone'
                  ? 'stone'
                  : 'wood';
            spawnBurst(particles, ev.x, ev.y, Math.min(8, Math.floor(ev.force)), 0.75, key, 'rect');
            flashes.push({
              x: ev.x,
              y: ev.y,
              life: 130,
              max: 130,
              radius: 10 + ev.force,
              color: 'rgba(255, 244, 224, 0.9)',
            });
            addShake(ev.force * 0.28);
            if (ev.force > 6.5) triggerHaptic('light');
          }
          break;
        }
        case 'crack': {
          audio.hit(5, ev.kind, ev.kind);
          spawnBurst(particles, ev.x, ev.y, 6, 0.8, ev.kind === 'glass' ? 'glass' : 'wood', 'shard');
          triggerHaptic('light');
          break;
        }
        case 'break_glass': {
          audio.glassShatter();
          spawnBurst(particles, ev.x, ev.y, 16, 1.35, 'glass', 'shard');
          flashes.push({ x: ev.x, y: ev.y, life: 160, max: 160, radius: 26, color: '#BEE7E8' });
          addShake(4.2);
          addHitStop(22);
          triggerHaptic('medium');
          break;
        }
        case 'break_wood': {
          audio.woodBreak();
          spawnBurst(particles, ev.x, ev.y, 14, 1.25, 'wood', 'rect');
          addShake(4.5);
          triggerHaptic('medium');
          break;
        }
        case 'bumper': {
          audio.bumper();
          spawnBurst(particles, ev.x, ev.y, 8, 1.0, 'jade', 'circle');
          flashes.push({ x: ev.x, y: ev.y, life: 180, max: 180, radius: 28, color: '#9AC5B7' });
          addShake(2.8);
          triggerHaptic('medium');
          break;
        }
        case 'rope_snap': {
          audio.ropeSnap();
          spawnBurst(particles, ev.x, ev.y, 12, 1.0, 'rope', 'rect');
          stamps.push({ x: ev.x, y: ev.y, text: '断', color: PALETTE.brassDark, life: 680, max: 680 });
          addHitStop(28);
          triggerHaptic('medium');
          break;
        }
        case 'tnt_blast': {
          audio.explosion();
          spawnBurst(particles, ev.x, ev.y, 28, 2.2, 'tnt', 'circle');
          spawnBurst(particles, ev.x, ev.y, 14, 1.9, 'wood', 'shard');
          flashes.push({ x: ev.x, y: ev.y, life: 280, max: 280, radius: ev.radius * 0.85, color: '#FF9E3D' });
          stamps.push({ x: ev.x, y: ev.y, text: '轰', color: PALETTE.tnt, life: 760, max: 760 });
          addShake(12);
          addHitStop(48);
          triggerHaptic('heavy');
          break;
        }
        case 'target_smash': {
          audio.shatterTarget();
          spawnBurst(particles, ev.x, ev.y, 22, 1.6, 'target', 'shard');
          flashes.push({ x: ev.x, y: ev.y, life: 220, max: 220, radius: 34, color: PALETTE.targetLight });
          stamps.push({ x: ev.x, y: ev.y, text: '破', color: PALETTE.target, life: 820, max: 820 });
          addShake(7.5);
          addHitStop(40);
          if (ev.remaining === 0 && !reduced()) slowMoMs = 560;
          triggerHaptic('heavy');
          break;
        }
        case 'target_out': {
          audio.shatterTarget();
          if (ev.remaining === 0 && !reduced()) slowMoMs = 420;
          triggerHaptic('medium');
          break;
        }
        case 'jade_broken': {
          audio.jadeBreak();
          spawnBurst(particles, ev.x, ev.y, 20, 1.4, 'jade', 'shard');
          stamps.push({ x: ev.x, y: ev.y, text: '碎', color: PALETTE.jadeDark, life: 900, max: 900 });
          addShake(7);
          addHitStop(45);
          triggerHaptic('error');
          break;
        }
        case 'win': {
          if (!winScheduled) {
            winScheduled = true;
            audio.win();
            triggerHaptic('success');
            const delay = reduced() ? 320 : 620;
            window.setTimeout(() => {
              if (alive) opts.onWin(ev.stars, ev.inkRatio);
            }, delay);
          }
          break;
        }
        case 'fail': {
          if (!failSent && !winScheduled) {
            failSent = true;
            triggerHaptic(ev.reason === 'jade_broken' ? 'error' : 'warning');
            opts.onFail(ev.reason);
          }
          break;
        }
      }
    }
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
    if (opts.getPaused() || sim.phase !== 'play' || sim.thrown || drawing) return;
    const point = pointerPoint(event);
    if (!point || !inDrawZone(point)) return;
    audio.unlock();
    drawing = true;
    stroke = [point];
    drawInkLeft = level.ink;
    crossedStar3 = false;
    crossedStar2 = false;
    triggerHaptic('selection');
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Touch sequences on some WebKit versions may reject pointer capture.
    }
  };

  const onMove = (event: PointerEvent) => {
    if (!drawing || !stroke) return;
    const raw = pointerPoint(event);
    if (!raw) return;
    const point = clampDraw(raw);
    const lastPt = stroke[stroke.length - 1];
    const dist = Math.hypot(point.x - lastPt.x, point.y - lastPt.y);
    if (dist < 2.2 || drawInkLeft <= 0) return;

    if (dist > drawInkLeft) {
      const t = drawInkLeft / dist;
      stroke.push({
        x: lastPt.x + (point.x - lastPt.x) * t,
        y: lastPt.y + (point.y - lastPt.y) * t,
      });
      drawInkLeft = 0;
    } else {
      stroke.push(point);
      drawInkLeft -= dist;
    }

    audio.brush(dist);
    if (Math.random() < 0.25) {
      spawnBurst(particles, point.x, point.y, 1, 0.35, 'ink', 'circle');
    }

    const ratio = drawInkLeft / level.ink;
    if (!crossedStar3 && ratio < level.starThresholds.three) {
      crossedStar3 = true;
      triggerHaptic('selection');
    }
    if (!crossedStar2 && ratio < level.starThresholds.two) {
      crossedStar2 = true;
      triggerHaptic('selection');
    }
    opts.onInk(ratio);
  };

  const onUp = () => {
    if (!drawing || !stroke) return;
    drawing = false;
    const path = stroke;
    stroke = null;

    const body = sim.dropStroke(path);
    if (!body) {
      drawInkLeft = level.ink;
      opts.onInk(1);
      return;
    }
    audio.inkDrop();
    triggerHaptic('light');
    spawnBurst(particles, body.position.x, body.position.y, 6, 0.65, 'ink', 'circle');
    opts.onInk(sim.inkRatio);
    opts.onThrown();
  };

  const onContextMenu = (event: Event) => event.preventDefault();

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  const frame = (now: number) => {
    if (!alive) return;
    const rawDt = Math.min(50, Math.max(0, now - lastNow));
    lastNow = now;

    const paused = opts.getPaused();
    let slowMoFactor = 1;

    if (!paused) {
      if (hitStopMs > 0) {
        hitStopMs = Math.max(0, hitStopMs - rawDt);
      } else {
        if (slowMoMs > 0) {
          slowMoMs = Math.max(0, slowMoMs - rawDt);
          slowMoFactor = 0.32;
        }
        const scaledDt = rawDt * slowMoFactor;
        accumulator = Math.min(accumulator + scaledDt, FIXED_DT * 4);
        while (accumulator >= FIXED_DT) {
          const events = sim.step(FIXED_DT);
          if (events.length > 0) handleEvents(events);
          accumulator -= FIXED_DT;
        }
      }

      // Update camera shake
      shake *= Math.exp(-rawDt / 105);
      shakeX = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      shakeY = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;

      // Update particles & VFX
      const vfxDt = rawDt * (slowMoFactor < 1 ? 0.5 : 1);
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life -= vfxDt;
        p.vy += (p.gravity ?? 0.045) * vfxDt;
        p.x += p.vx * vfxDt * 0.06;
        p.y += p.vy * vfxDt * 0.06;
        p.rot += p.vr * (vfxDt / 16);
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = flashes.length - 1; i >= 0; i -= 1) {
        flashes[i].life -= vfxDt;
        if (flashes[i].life <= 0) flashes.splice(i, 1);
      }
      for (let i = stamps.length - 1; i >= 0; i -= 1) {
        stamps[i].life -= rawDt;
        if (stamps[i].life <= 0) stamps.splice(i, 1);
      }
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
      renderScene(ctx, cssW, cssH, sim, {
        stroke: drawing ? stroke : null,
        particles,
        flashes,
        stamps,
        shakeX,
        shakeY,
        drawing,
        hintTier: opts.getHintTier(),
        slowMoFactor,
        time: now,
      });
    }

    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);
  opts.onInk(1);

  return {
    snapshot(): SmashSnapshot {
      return {
        level: level.index,
        targetsLeft: sim.targetsRemaining(),
        jadesLeft: sim.jadesRemaining(),
        inkBodies: sim.inkBodyCount(),
        collisions: sim.collisions,
        phase: sim.phase,
        failReason: sim.failReason,
        drawing,
        thrown: sim.thrown,
        ink: drawing ? drawInkLeft / level.ink : sim.inkRatio,
        idleMs: Math.round(sim.stillForMs),
        maxSpeed: sim.maxBodySpeed(),
      };
    },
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
      canvas.removeEventListener('contextmenu', onContextMenu);
      sim.destroy();
    },
  };
}
