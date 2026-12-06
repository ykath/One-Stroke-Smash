import { useState } from 'react';
import { CHAPTERS, LEVELS, levelsInChapter } from '../game/levels';
import { totalStars, type SaveData } from '../game/storage';
import type { ChapterId } from '../game/types';
import { BackIcon, GearIcon, LockIcon, SealBadge, StarIcon } from './Icons';

type Props = {
  save: SaveData;
  initialChapter?: ChapterId;
  onSelectLevel: (levelIndex: number) => void;
  onBack: () => void;
  onOpenSettings: () => void;
};

export function ChapterMap({
  save,
  initialChapter = 1,
  onSelectLevel,
  onBack,
  onOpenSettings,
}: Props) {
  const [activeChapter, setActiveChapter] = useState<ChapterId>(initialChapter);
  const stars = totalStars(save);
  const maxStars = LEVELS.length * 3;
  const chapter = CHAPTERS.find((c) => c.id === activeChapter) ?? CHAPTERS[0];
  const levels = levelsInChapter(activeChapter);

  const isLevelUnlocked = (idx: number, chapUnlockStars: number) => {
    if (idx <= save.unlockedMax) return true;
    // Also allow opening first level of a chapter once star threshold is met
    const firstInChapter = (chapter.id - 1) * 5 + 1;
    if (idx === firstInChapter && stars >= chapUnlockStars) return true;
    return false;
  };

  return (
    <div
      className="flex h-dvh w-full flex-col overflow-hidden text-ink transition-colors duration-300 safe-top safe-bottom"
      style={{ backgroundColor: chapter.deskBg }}
    >
      {/* Header */}
      <header className="mx-auto flex w-full max-w-lg items-center justify-between px-4 pt-3 pb-2">
        <button
          type="button"
          data-testid="map-back"
          onClick={onBack}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-paper/90 text-ink shadow-sm border border-black/5 active:scale-95"
          aria-label="返回首页"
        >
          <BackIcon />
        </button>

        <div className="text-center">
          <div className="text-[10px] font-semibold tracking-[0.22em] text-stone-500">
            TWENTY TRIALS
          </div>
          <h1 className="font-serif text-lg font-bold">二十关卷轴</h1>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-paper/90 text-ink shadow-sm border border-black/5 active:scale-95"
          aria-label="设置"
        >
          <GearIcon />
        </button>
      </header>

      {/* Chapter tabs */}
      <div className="mx-auto grid w-full max-w-lg grid-cols-4 gap-2 px-4 py-2">
        {CHAPTERS.map((ch) => {
          const selected = ch.id === activeChapter;
          const chapLevels = levelsInChapter(ch.id);
          const chapStars = chapLevels.reduce((s, l) => s + (save.records[l.index]?.stars ?? 0), 0);
          return (
            <button
              key={ch.id}
              type="button"
              data-testid={`tab-chapter-${ch.id}`}
              onClick={() => setActiveChapter(ch.id)}
              className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl px-1.5 py-2 text-center transition active:scale-95 ${
                selected
                  ? 'bg-paper shadow-md ring-2'
                  : 'bg-paper/55 text-stone-500 hover:bg-paper/80'
              }`}
              style={selected ? { '--tw-ring-color': ch.accent } as React.CSSProperties : undefined}
            >
              <span
                className="font-serif text-sm font-bold"
                style={{ color: selected ? ch.accent : undefined }}
              >
                {ch.title.slice(0, 2)}
              </span>
              <span className="mt-0.5 text-[11px] tabular-nums text-stone-500">
                ★ {chapStars}/15
              </span>
            </button>
          );
        })}
      </div>

      {/* Chapter Banner & 5 Level Cards */}
      <main className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col overflow-y-auto px-4 pb-6 pt-1">
        <div
          className="mb-3 flex items-center gap-3.5 rounded-3xl p-4 shadow-sm border border-black/5"
          style={{ backgroundColor: chapter.paperBg }}
        >
          <SealBadge char={chapter.sealChar} color={chapter.accent} size="md" />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold tracking-[0.18em] text-stone-400">
              {chapter.english}
            </div>
            <div className="font-serif text-xl font-bold text-ink">{chapter.title}</div>
            <p className="mt-0.5 text-xs text-stone-500">{chapter.description}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {levels.map((lvl) => {
            const rec = save.records[lvl.index];
            const unlocked = isLevelUnlocked(lvl.index, chapter.unlockStars);
            const hasJade = lvl.blocks.some((b) => b.kind === 'jade');
            return (
              <button
                key={lvl.index}
                type="button"
                data-testid={`level-card-${lvl.index}`}
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl.index)}
                className={`flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left transition ${
                  unlocked
                    ? 'bg-paper shadow-sm border border-black/5 hover:bg-white active:scale-[0.985]'
                    : 'cursor-not-allowed bg-paper/45 opacity-60'
                }`}
              >
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-serif text-lg font-bold"
                  style={{
                    backgroundColor: unlocked ? `${chapter.accent}18` : 'rgba(120,113,108,0.12)',
                    color: unlocked ? chapter.accent : '#78716c',
                  }}
                >
                  {unlocked ? String(lvl.index).padStart(2, '0') : <LockIcon className="h-5 w-5" />}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base font-bold text-ink">{lvl.name}</span>
                    <span className="rounded-full bg-desk/70 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                      {lvl.subtitle}
                    </span>
                    {hasJade && (
                      <span className="rounded-full bg-[#2E8B6E]/15 px-2 py-0.5 text-[10px] font-semibold text-[#1A5A46]">
                        护玉
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-stone-500">
                    {rec
                      ? `最佳剩余墨水 ${Math.round(rec.bestInk * 100)}%`
                      : unlocked
                        ? '尚未破阵 · 点击挑战'
                        : '通关前一关解锁'}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  {[1, 2, 3].map((n) => (
                    <StarIcon key={n} filled={Boolean(rec && rec.stars >= n)} className="h-5 w-5" />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom total star bar */}
        <div className="mt-4 rounded-2xl bg-paper/85 px-4 py-3 shadow-sm border border-black/5">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-600">
            <span>全卷宗收集进度</span>
            <span className="tabular-nums">
              ★ {stars} / {maxStars}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-200/90">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${(stars / maxStars) * 100}%`,
                backgroundColor: chapter.accent,
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
