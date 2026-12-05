import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import type { LevelDef } from './types';
import { createSession, type Session } from './session';

export type GameApi = Pick<Session, 'snapshot' | 'clientFromWorld'>;

type Props = {
  level: LevelDef;
  muted: boolean;
  apiRef: MutableRefObject<GameApi | null>;
  onInk: (ratio: number) => void;
  onWin: (stars: 1 | 2 | 3) => void;
  onGiveUp: () => void;
};

export function GameCanvas({ level, muted, apiRef, onInk, onWin, onGiveUp }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const hooksRef = useRef({ onInk, onWin, onGiveUp });
  hooksRef.current = { onInk, onWin, onGiveUp };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const session = createSession(canvas, level, () => mutedRef.current, {
      onInk: (ratio) => hooksRef.current.onInk(ratio),
      onWin: (stars) => hooksRef.current.onWin(stars as 1 | 2 | 3),
      onGiveUp: () => hooksRef.current.onGiveUp(),
    });
    apiRef.current = session;
    return () => {
      apiRef.current = null;
      session.destroy();
    };
  }, [apiRef, level]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="game-canvas"
      aria-label="游戏画布。在上方虚线区域内按住并拖动，松手后墨水会落下去。"
      className="h-full w-full touch-none"
    />
  );
}
