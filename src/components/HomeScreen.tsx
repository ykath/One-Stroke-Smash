import { CHAPTERS, LEVELS } from '../game/levels';
import { totalStars, type SaveData } from '../game/storage';
import { GearIcon, MapIcon, PlayIcon, SealBadge, StarIcon } from './Icons';

type Props = {
  save: SaveData;
  onContinue: () => void;
  onOpenMap: () => void;
  onOpenSettings: () => void;
};

export function HomeScreen({ save, onContinue, onOpenMap, onOpenSettings }: Props) {
  const stars = totalStars(save);
  const maxStars = LEVELS.length * 3;
  const nextLevel = LEVELS[Math.min(LEVELS.length - 1, save.unlockedMax - 1)];
  const clearedCount = Object.keys(save.records).length;

  return (
    <div className="relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden bg-desk px-5 text-ink safe-top safe-bottom">
      {/* Decorative subtle stationery background arcs */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-25 blur-2xl"
        style={{ background: 'radial-gradient(circle, #C84238 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full opacity-25 blur-2xl"
        style={{ background: 'radial-gradient(circle, #5E8B7E 0%, transparent 70%)' }}
      />

      {/* Top utility bar */}
      <div className="z-10 flex w-full max-w-md items-center justify-between pt-3">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-paper/90 px-3.5 py-2 text-xs font-semibold shadow-sm border border-[#e0d5c6]">
          <StarIcon filled className="h-4 w-4" />
          <span className="tabular-nums text-ink">{stars}</span>
          <span className="text-stone-400">/ {maxStars}</span>
        </div>

        <button
          type="button"
          data-testid="home-settings"
          onClick={onOpenSettings}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-paper/90 text-ink shadow-sm border border-[#e0d5c6] transition active:scale-95"
          aria-label="设置"
        >
          <GearIcon className="h-5 w-5" />
        </button>
      </div>

      {/* Center hero stationery card */}
      <div className="z-10 my-auto flex w-full max-w-md flex-col items-center py-4">
        <div className="relative w-full rounded-[2rem] bg-paper px-7 py-9 text-center shadow-[0_18px_50px_rgba(65,48,34,0.12)] border border-[#e5dacb]">
          {/* Subtle top red hairline */}
          <div className="mx-auto mb-5 flex items-center justify-center gap-3">
            <SealBadge char="墨" color="#C84238" size="lg" />
          </div>

          <div className="text-[11px] font-semibold tracking-[0.28em] text-stone-400">
            ONE-STROKE SMASH
          </div>
          <h1 className="mt-1.5 font-serif text-4xl font-bold tracking-tight text-ink">
            一笔造物
          </h1>
          <p className="mt-1.5 font-serif text-base text-stone-500">
            物理拆迁队 · 二十关匠心版
          </p>

          <p className="mx-auto mt-4 max-w-[17rem] text-xs leading-relaxed text-stone-500">
            在宣纸上方一笔成形，松手化墨为重。借杠杆、琉璃、钟摆与爆竹，将朱砂球尽数破除。
          </p>

          {/* Four chapter seals preview */}
          <div className="mt-6 grid grid-cols-4 gap-2 rounded-2xl bg-desk/55 p-2.5">
            {CHAPTERS.map((ch) => (
              <div key={ch.id} className="flex flex-col items-center py-1">
                <SealBadge char={ch.sealChar} color={ch.accent} size="sm" />
                <span className="mt-1.5 text-[11px] font-semibold text-stone-600">{ch.title.slice(0, 2)}</span>
              </div>
            ))}
          </div>

          {/* Primary actions */}
          <div className="mt-7 flex flex-col gap-3">
            <button
              type="button"
              data-testid="btn-continue"
              onClick={onContinue}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-ink px-6 text-base font-semibold text-paper shadow-lg transition hover:bg-[#1a2429] active:scale-[0.98]"
            >
              <PlayIcon className="h-5 w-5 text-cinnabar" />
              <span>
                {clearedCount === 0
                  ? '开始第一关 · 落墨破门'
                  : clearedCount >= LEVELS.length
                    ? `再战第 ${nextLevel.index} 关 · ${nextLevel.name}`
                    : `继续第 ${nextLevel.index} 关 · ${nextLevel.name}`}
              </span>
            </button>

            <button
              type="button"
              data-testid="btn-open-map"
              onClick={onOpenMap}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-white/90 px-5 text-sm font-semibold text-ink shadow-sm border border-[#e3d8c9] transition hover:bg-white active:scale-[0.98]"
            >
              <MapIcon className="h-4 w-4 text-moss" />
              <span>二十关卷轴地图（已破 {clearedCount}/{LEVELS.length}）</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer note */}
      <footer className="z-10 pb-3 text-center text-[11px] tracking-wide text-stone-400">
        纯离线物理仿真 · 支持触觉反馈与全屏游玩
      </footer>
    </div>
  );
}
