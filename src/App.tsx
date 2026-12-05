import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas, type GameApi } from './game/GameCanvas';
import { LEVELS } from './game/levels';
import type { SmashSnapshot } from './vite-env';

function Star({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-8 w-8 ${filled ? 'text-cinnabar' : 'text-stone-300'}`} aria-hidden>
      <path
        fill="currentColor"
        d="M12 2.6l2.7 5.6 6.2.9-4.5 4.3 1.1 6.1L12 16.6 6.5 19.5l1.1-6.1L3.1 9.1l6.2-.9L12 2.6z"
      />
    </svg>
  );
}

const emptySnapshot = (level: number): SmashSnapshot => ({
  level,
  targetsLeft: 0,
  inkBodies: 0,
  collisions: 0,
  phase: 'play',
  drawing: false,
  ink: 1,
  idleMs: 0,
  maxSpeed: 0,
});

export default function App() {
  const [levelIndex, setLevelIndex] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [ink, setInk] = useState(1);
  const [muted, setMuted] = useState(false);
  const [phase, setPhase] = useState<'play' | 'won' | 'retry'>('play');
  const [stars, setStars] = useState<1 | 2 | 3>(1);
  const api = useRef<GameApi | null>(null);
  const level = LEVELS[levelIndex];

  const reset = useCallback(() => {
    setPhase('play');
    setInk(1);
    setNonce((n) => n + 1);
  }, []);

  const goTo = useCallback((index: number) => {
    setLevelIndex((index + LEVELS.length) % LEVELS.length);
    setPhase('play');
    setInk(1);
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'r' || event.key === 'R') reset();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reset]);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__smash = {
      setLevel: (index: number) => goTo(index),
      reset,
      snapshot: () => api.current?.snapshot() ?? emptySnapshot(level.index),
      clientFromWorld: (x: number, y: number) => api.current?.clientFromWorld(x, y) ?? { x, y },
    };
    return () => {
      delete window.__smash;
    };
  }, [goTo, reset, level.index]);

  const praise = stars === 3 ? '墨水充沛' : stars === 2 ? '刚刚好' : '用力过猛';

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-desk text-ink">
      <header className="z-10 flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
        <div className="min-w-[10rem]">
          <div className="text-[11px] font-semibold tracking-[0.22em] text-stone-500">ONE-STROKE SMASH</div>
          <h1 className="font-serif text-xl leading-tight text-ink">一笔造物 · 物理拆迁队</h1>
        </div>

        <div className="rounded-full bg-paper px-3 py-1 text-sm font-semibold shadow-sm">
          Level {level.index}/5
          <span className="ml-2 font-normal text-stone-500">{level.name}</span>
        </div>

        <div className="flex min-w-[9rem] flex-1 items-center gap-2 sm:max-w-xs">
          <span className="shrink-0 text-xs font-semibold tracking-wide text-stone-500">墨水</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#ddd4c8]" data-testid="ink-track">
            <div
              data-testid="ink-bar"
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${Math.max(0, Math.min(1, ink)) * 100}%`,
                background: ink > 0.35 ? '#5E8B7E' : '#C6453C',
              }}
            />
          </div>
          <span className="w-10 text-right text-xs tabular-nums text-stone-500">{Math.round(ink * 100)}%</span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="btn-reset"
            onClick={reset}
            className="rounded-full bg-paper px-3 py-1.5 text-sm font-semibold shadow-sm transition hover:bg-white"
          >
            重置
          </button>
          <button
            type="button"
            data-testid="btn-mute"
            aria-pressed={muted}
            onClick={() => setMuted((value) => !value)}
            className="rounded-full bg-paper px-3 py-1.5 text-sm font-semibold shadow-sm transition hover:bg-white"
          >
            {muted ? '开声' : '静音'}
          </button>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        <GameCanvas
          key={`${level.index}-${nonce}`}
          level={level}
          muted={muted}
          apiRef={api}
          onInk={setInk}
          onWin={(next) => {
            setStars(next);
            setPhase('won');
          }}
          onGiveUp={() => setPhase((current) => (current === 'won' ? current : 'retry'))}
        />

        {phase === 'retry' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
            <div
              data-testid="retry-banner"
              className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-paper/95 px-5 py-3 shadow-lg backdrop-blur"
            >
              <div>
                <div className="font-serif text-lg">再试一次</div>
                <div className="text-sm text-stone-500">画面静止了，红球还在场上</div>
              </div>
              <button
                type="button"
                data-testid="btn-retry"
                onClick={reset}
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper"
              >
                再试一次
              </button>
            </div>
          </div>
        )}

        {phase === 'won' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#2c2824]/25 px-4 backdrop-blur-[2px]">
            <div
              role="dialog"
              aria-label="通关"
              data-testid="win-card"
              className="w-full max-w-sm rounded-3xl bg-paper px-8 py-7 text-center shadow-2xl"
            >
              <div className="text-xs font-semibold tracking-[0.2em] text-stone-500">LEVEL {level.index} CLEAR</div>
              <h2 className="mt-1 font-serif text-3xl">通关</h2>
              <p className="mt-1 text-stone-500">{level.name} · {praise}</p>
              <div className="mt-4 flex justify-center gap-2" data-testid="stars">
                {[1, 2, 3].map((n) => (
                  <Star key={n} filled={n <= stars} />
                ))}
              </div>
              <p className="mt-3 text-sm text-stone-500">剩余墨水 {Math.round(ink * 100)}%</p>
              <div className="mt-6 flex justify-center gap-3">
                <button
                  type="button"
                  data-testid="btn-replay"
                  onClick={reset}
                  className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm"
                >
                  重玩
                </button>
                <button
                  type="button"
                  data-testid="btn-next"
                  onClick={() => goTo(levelIndex + 1)}
                  className="rounded-full bg-cinnabar px-4 py-2 text-sm font-semibold text-white"
                >
                  {levelIndex < LEVELS.length - 1 ? '下一关' : '从头再来'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
