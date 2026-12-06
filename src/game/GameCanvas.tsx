import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import type { SoundEngine } from './audio';
import { createSession, type Session } from './session';
import type { FailReason, HintTier, LevelDef } from './types';

export type GameApi = Pick<Session, 'snapshot' | 'clientFromWorld'>;

type Props = {
  level: LevelDef;
  audio: SoundEngine;
  paused: boolean;
  reducedMotion: boolean;
  hintTier: HintTier;
  apiRef: MutableRefObject<GameApi | null>;
  onInk: (ratio: number) => void;
  onThrown: () => void;
  onWin: (stars: 1 | 2 | 3, inkRatio: number) => void;
  onFail: (reason: FailReason) => void;
};

export function GameCanvas({
  level,
  audio,
  paused,
  reducedMotion,
  hintTier,
  apiRef,
  onInk,
  onThrown,
  onWin,
  onFail,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;
  const hintRef = useRef(hintTier);
  hintRef.current = hintTier;
  const hooksRef = useRef({ onInk, onThrown, onWin, onFail });
  hooksRef.current = { onInk, onThrown, onWin, onFail };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const session = createSession(canvas, {
      level,
      audio,
      getPaused: () => pausedRef.current,
      getReducedMotion: () => reducedRef.current,
      getHintTier: () => hintRef.current,
      onInk: (r) => hooksRef.current.onInk(r),
      onThrown: () => hooksRef.current.onThrown(),
      onWin: (stars, ratio) => hooksRef.current.onWin(stars, ratio),
      onFail: (reason) => hooksRef.current.onFail(reason),
    });
    apiRef.current = session;
    return () => {
      apiRef.current = null;
      session.destroy();
    };
  }, [apiRef, audio, level]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="game-canvas"
      aria-label="游戏画布。在上方落墨区内按住并拖动，松手后墨水化为重物下落。"
      className="h-full w-full touch-none select-none"
    />
  );
}
