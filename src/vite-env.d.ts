/// <reference types="vite/client" />

import type { FailReason } from './game/types';

export type SmashPhase = 'play' | 'won' | 'retry';

export type SmashSnapshot = {
  level: number;
  targetsLeft: number;
  jadesLeft: number;
  inkBodies: number;
  collisions: number;
  phase: SmashPhase;
  failReason: FailReason | null;
  drawing: boolean;
  thrown: boolean;
  ink: number;
  idleMs: number;
  maxSpeed: number;
};

declare global {
  interface Window {
    __smash?: {
      setLevel: (index: number) => void;
      reset: () => void;
      snapshot: () => SmashSnapshot;
      clientFromWorld: (x: number, y: number) => { x: number; y: number };
    };
  }
}

export {};
