import { useCallback, useEffect, useRef, useState } from 'react';
import type { SoundEngine } from '../game/audio';
import { GameCanvas, type GameApi } from '../game/GameCanvas';
import { LEVELS } from '../game/levels';
import type { GameSettings } from '../game/storage';
import {
  chapterOf,
  type FailReason,
  type HintTier,
  type LevelDef,
} from '../game/types';
import { triggerHaptic } from '../platform/ios';
import {
  BackIcon,
  HintIcon,
  PauseIcon,
  ResetIcon,
  SealBadge,
  StarIcon,
} from './Icons';

type Props = {
  level: LevelDef;
  audio: SoundEngine;
  settings: GameSettings;
  apiRef: React.MutableRefObject<GameApi | null>;
  onUpdateSettings: (next: GameSettings) => void;
  onBackToMap: () => void;
  onLevelComplete: (stars: 1 | 2 | 3, inkRatio: number) => {
    isNewBestInk: boolean;
    isNewBestStars: boolean;
  };
  onNextLevel: () => void;
};

export function GameView({
  level,
  audio,
  settings,
  apiRef,
  onUpdateSettings,
  onBackToMap,
  onLevelComplete,
  onNextLevel,
}: Props) {
  const [nonce, setNonce] = useState(0);
  const [ink, setInk] = useState(1);
  const [thrown, setThrown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hintTier, setHintTier] = useState<HintTier>(0);
  const [phase, setPhase] = useState<'play' | 'won' | 'retry'>('play');
  const [failReason, setFailReason] = useState<FailReason | null>(null);
  const [stars, setStars] = useState<1 | 2 | 3>(1);
  const [winInk, setWinInk] = useState(1);
  const [isNewBestInk, setIsNewBestInk] = useState(false);
  const prevLevelRef = useRef(level.index);

  const chapter = chapterOf(level.chapter);
  const hasJade = level.blocks.some((b) => b.kind === 'jade');
  const isFinalLevel = level.index === LEVELS.length;

  // Reset local HUD state whenever level changes
  useEffect(() => {
    if (prevLevelRef.current !== level.index) {
      prevLevelRef.current = level.index;
      setPhase('play');
      setFailReason(null);
      setThrown(false);
      setPaused(false);
      setHintTier(0);
      setInk(1);
      setIsNewBestInk(false);
    }
  }, [level.index]);

  const reset = useCallback(() => {
    audio.uiTap();
    triggerHaptic('selection');
    setPhase('play');
    setFailReason(null);
    setThrown(false);
    setPaused(false);
    setInk(1);
    setNonce((n) => n + 1);
  }, [audio]);

  const cycleHint = useCallback(() => {
    audio.uiTap();
    triggerHaptic('selection');
    setHintTier((prev) => (prev < 3 ? ((prev + 1) as HintTier) : 3));
  }, [audio]);

  // Keyboard shortcuts for desktop testing/play
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'r' || event.key === 'R') reset();
      if (event.key === 'Escape' && phase === 'play') setPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, reset]);

  const handleWin = useCallback(
    (earnedStars: 1 | 2 | 3, remainingInk: number) => {
      setStars(earnedStars);
      setWinInk(remainingInk);
      const res = onLevelComplete(earnedStars, remainingInk);
      setIsNewBestInk(res.isNewBestInk);
      setPhase('won');
    },
    [onLevelComplete],
  );

  const handleFail = useCallback((reason: FailReason) => {
    setFailReason(reason);
    setPhase((cur) => (cur === 'won' ? cur : 'retry'));
  }, []);

  const praise = stars === 3 ? '神来之笔' : stars === 2 ? '恰到好处' : '力拔山河';
  const sealChar = stars === 3 ? '绝' : stars === 2 ? '妙' : '破';

  const t3 = level.starThresholds.three * 100;
  const t2 = level.starThresholds.two * 100;
  const inkBarColor =
    ink >= level.starThresholds.three
      ? '#5E8B7E'
      : ink >= level.starThresholds.two
        ? '#C59A4B'
        : '#C84238';

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden text-ink safe-top safe-bottom"
      style={{ backgroundColor: chapter.deskBg }}
    >
      {/* Compact iOS-grade top HUD */}
      <header className="z-20 mx-auto w-full max-w-lg px-3 pt-2 pb-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="btn-back-map"
            onClick={() => {
              audio.uiTap();
              onBackToMap();
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper/92 text-ink shadow-sm border border-black/5 active:scale-95"
            aria-label="返回选关"
          >
            <BackIcon />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-paper/92 px-3.5 py-2 shadow-sm border border-black/5">
            <span
              className="shrink-0 font-serif text-xs font-bold"
              style={{ color: chapter.accent }}
            >
              Lv.{String(level.index).padStart(2, '0')}
            </span>
            <span className="truncate font-serif text-sm font-bold text-ink">{level.name}</span>
            <span className="ml-auto hidden shrink-0 text-[11px] text-stone-400 sm:inline">
              {level.subtitle}
            </span>
          </div>

          <button
            type="button"
            data-testid="btn-hint"
            onClick={cycleHint}
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-sm border border-black/5 transition active:scale-95 ${
              hintTier > 0 ? 'bg-[#C59A4B] text-white' : 'bg-paper/92 text-ink'
            }`}
            aria-label={`提示（当前 ${hintTier}/3 阶）`}
          >
            <HintIcon className="h-5 w-5" />
            {hintTier > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-paper">
                {hintTier}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="btn-reset"
            onClick={reset}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper/92 text-ink shadow-sm border border-black/5 active:scale-95"
            aria-label="重置本关"
          >
            <ResetIcon className="h-5 w-5" />
          </button>

          <button
            type="button"
            data-testid="btn-pause"
            onClick={() => {
              audio.uiTap();
              setPaused(true);
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper/92 text-ink shadow-sm border border-black/5 active:scale-95"
            aria-label="暂停"
          >
            <PauseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Ink Gauge with 2★ / 3★ threshold markers */}
        <div className="mt-2 flex items-center gap-2.5 px-1">
          <span className="shrink-0 text-[11px] font-semibold tracking-wider text-stone-500">
            墨量
          </span>
          <div
            className="relative h-3 flex-1 overflow-hidden rounded-full bg-[#d6ccbe] shadow-inner"
            data-testid="ink-track"
          >
            <div
              data-testid="ink-bar"
              className="h-full rounded-full transition-[width,background-color] duration-75"
              style={{
                width: `${Math.max(0, Math.min(1, ink)) * 100}%`,
                backgroundColor: inkBarColor,
              }}
            />
            {/* 2-star tick */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-paper/90"
              style={{ left: `${t2}%` }}
              title="2星线"
            />
            {/* 3-star tick */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#FFF4D6]"
              style={{ left: `${t3}%` }}
              title="3星线"
            />
          </div>
          <span className="w-10 text-right text-xs font-semibold tabular-nums text-stone-600">
            {Math.round(ink * 100)}%
          </span>
        </div>
      </header>

      {/* Main Canvas Area */}
      <main className="relative min-h-0 flex-1">
        {/* Non-shifting floating badges for Jade protection or active Hint tier */}
        {(hasJade || (hintTier > 0 && !thrown)) && (
          <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex flex-wrap items-center justify-center gap-1.5 px-3">
            {hasJade && (
              <span className="inline-flex items-center gap-1 rounded-full bg-paper/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#1A5A46] shadow-sm backdrop-blur-sm border border-[#2E8B6E]/25">
                ● 护玉关卡：勿伤青玉
              </span>
            )}
            {hintTier > 0 && !thrown && (
              <span className="inline-flex items-center gap-1 rounded-full bg-paper/92 px-2.5 py-0.5 text-[11px] font-semibold text-[#7A591D] shadow-sm backdrop-blur-sm border border-[#C59A4B]/30">
                {hintTier === 1
                  ? '提示 1/3：思路已显（再点标落点）'
                  : hintTier === 2
                    ? '提示 2/3：落点已标（再点看示范）'
                    : '提示 3/3：虚线示范笔迹演示中'}
              </span>
            )}
          </div>
        )}

        <GameCanvas
          key={`${level.index}-${nonce}`}
          level={level}
          audio={audio}
          paused={paused}
          reducedMotion={settings.reducedMotion}
          hintTier={hintTier}
          apiRef={apiRef}
          onInk={setInk}
          onThrown={() => setThrown(true)}
          onWin={handleWin}
          onFail={handleFail}
        />

        {/* Zero-wait floating Quick Retry pill after dropping ink */}
        {thrown && phase === 'play' && !paused && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
            <button
              type="button"
              data-testid="btn-quick-retry"
              onClick={reset}
              className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full bg-paper/92 px-5 py-2 text-sm font-semibold text-ink shadow-lg backdrop-blur border border-black/5 transition active:scale-95"
            >
              <ResetIcon className="h-4 w-4 text-cinnabar" />
              <span>立即重来</span>
            </button>
          </div>
        )}

        {/* Retry / Fail Banner */}
        {phase === 'retry' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-4">
            <div
              data-testid="retry-banner"
              className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-3xl bg-paper/96 px-5 py-3.5 shadow-2xl backdrop-blur border border-[#dfd4c6]"
            >
              <div className="min-w-0">
                <div className="font-serif text-base font-bold text-ink">
                  {failReason === 'jade_broken' ? '青玉受损' : '差一点点'}
                </div>
                <div className="text-xs text-stone-500">
                  {failReason === 'jade_broken'
                    ? '保护目标被击碎或坠落，换个落点再试'
                    : '场内已静止，仍有朱砂球未被清除'}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {hintTier < 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      cycleHint();
                      reset();
                    }}
                    className="min-h-[44px] rounded-full bg-[#C59A4B]/18 px-3.5 text-xs font-semibold text-[#7A591D] active:scale-95"
                  >
                    看提示
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-retry"
                  onClick={reset}
                  className="min-h-[44px] rounded-full bg-ink px-4 text-sm font-semibold text-paper shadow active:scale-95"
                >
                  再试一次
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {paused && phase === 'play' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1e1b18]/35 px-5 backdrop-blur-[3px]">
            <div
              role="dialog"
              aria-label="已暂停"
              className="w-full max-w-xs rounded-3xl bg-paper px-6 py-6 text-center shadow-2xl border border-[#dfd5c7]"
            >
              <div className="text-[10px] font-semibold tracking-[0.22em] text-stone-400">PAUSED</div>
              <h2 className="mt-1 font-serif text-2xl font-bold text-ink">暂歇片刻</h2>
              <p className="mt-1 text-xs text-stone-500">
                第 {level.index} 关 · {level.name}
              </p>

              {/* Inline quick toggles */}
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, sfx: !settings.sfx })}
                  className={`min-h-[44px] flex-1 rounded-2xl text-xs font-semibold transition ${
                    settings.sfx ? 'bg-moss text-white' : 'bg-desk text-stone-500'
                  }`}
                >
                  音效：{settings.sfx ? '开' : '关'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, bgm: !settings.bgm })}
                  className={`min-h-[44px] flex-1 rounded-2xl text-xs font-semibold transition ${
                    settings.bgm ? 'bg-moss text-white' : 'bg-desk text-stone-500'
                  }`}
                >
                  雅乐：{settings.bgm ? '开' : '关'}
                </button>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    audio.uiTap();
                    setPaused(false);
                  }}
                  className="min-h-[48px] w-full rounded-2xl bg-ink text-sm font-semibold text-paper shadow active:scale-98"
                >
                  继续闯关
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="min-h-[44px] w-full rounded-2xl bg-white text-sm font-semibold text-ink shadow-sm border border-stone-200"
                >
                  重开本关
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audio.uiTap();
                    onBackToMap();
                  }}
                  className="min-h-[44px] w-full rounded-2xl bg-transparent text-sm font-semibold text-stone-500"
                >
                  返回二十关地图
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Victory Modal */}
        {phase === 'won' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1f1b17]/32 px-5 backdrop-blur-[3px]">
            <div
              role="dialog"
              aria-label="通关"
              data-testid="win-card"
              className="w-full max-w-sm rounded-[2rem] bg-paper px-7 py-7 text-center shadow-2xl border border-[#e3d8c9]"
            >
              <div className="mx-auto mb-3 flex justify-center">
                <div className="animate-stamp">
                  <SealBadge char={sealChar} color={chapter.accent} size="lg" />
                </div>
              </div>

              <div className="text-[11px] font-semibold tracking-[0.22em] text-stone-400">
                LEVEL {String(level.index).padStart(2, '0')} CLEAR
              </div>
              <h2 className="mt-1 font-serif text-3xl font-bold text-ink">
                {isFinalLevel ? '宗师圆满' : '破阵成功'}
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                {level.name} · {praise}
              </p>

              <div className="mt-4 flex justify-center gap-2.5" data-testid="stars">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className={n <= stars ? 'animate-star-pop' : ''}
                    style={{ animationDelay: `${(n - 1) * 110}ms` }}
                  >
                    <StarIcon filled={n <= stars} className="h-9 w-9" />
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-center gap-2 text-sm text-stone-500">
                <span>剩余墨水 {Math.round(winInk * 100)}%</span>
                {isNewBestInk && (
                  <span className="rounded-full bg-cinnabar/15 px-2 py-0.5 text-[11px] font-bold text-cinnabar">
                    新纪录
                  </span>
                )}
              </div>

              {isFinalLevel && (
                <p className="mt-2 rounded-2xl bg-desk/60 px-3 py-2 text-xs text-stone-600">
                  恭喜通关全部 20 道匠心关卡！可返回卷轴挑战全 60★ 圆满收藏。
                </p>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  data-testid="btn-replay"
                  onClick={reset}
                  className="min-h-[48px] flex-1 rounded-2xl bg-white text-sm font-semibold text-ink shadow-sm border border-stone-200 active:scale-95"
                >
                  重玩省墨
                </button>
                <button
                  type="button"
                  data-testid="btn-next"
                  onClick={() => {
                    audio.uiTap();
                    if (isFinalLevel) onBackToMap();
                    else onNextLevel();
                  }}
                  className="min-h-[48px] flex-1 rounded-2xl bg-cinnabar text-sm font-semibold text-white shadow-md active:scale-95"
                >
                  {isFinalLevel ? '返回总卷轴' : '下一关'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
