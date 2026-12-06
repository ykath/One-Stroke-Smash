export type LevelRecord = {
  stars: 1 | 2 | 3;
  bestInk: number; // 0..1
  clears: number;
};

export type GameSettings = {
  sfx: boolean;
  bgm: boolean;
  haptics: boolean;
  reducedMotion: boolean;
};

export type SaveData = {
  version: 2;
  unlockedMax: number; // 1-based highest level unlocked
  records: Record<number, LevelRecord>;
  settings: GameSettings;
};

const STORAGE_KEY = 'one_stroke_smash_save_v2';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function defaultSave(): SaveData {
  return {
    version: 2,
    unlockedMax: 1,
    records: {},
    settings: {
      sfx: true,
      bgm: true,
      haptics: true,
      reducedMotion: prefersReducedMotion(),
    },
  };
}

export function loadSave(): SaveData {
  if (typeof window === 'undefined') return defaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || parsed.version !== 2) return defaultSave();
    const base = defaultSave();
    return {
      version: 2,
      unlockedMax: Math.max(1, Math.min(20, Number(parsed.unlockedMax) || 1)),
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      settings: {
        sfx: parsed.settings?.sfx ?? base.settings.sfx,
        bgm: parsed.settings?.bgm ?? base.settings.bgm,
        haptics: parsed.settings?.haptics ?? base.settings.haptics,
        reducedMotion: parsed.settings?.reducedMotion ?? base.settings.reducedMotion,
      },
    };
  } catch {
    return defaultSave();
  }
}

export function persistSave(save: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-browsing errors cleanly.
  }
}

export function totalStars(save: SaveData): number {
  return Object.values(save.records).reduce((sum, rec) => sum + (rec?.stars ?? 0), 0);
}

export function recordLevelClear(
  save: SaveData,
  levelIndex: number,
  stars: 1 | 2 | 3,
  inkRatio: number,
  totalLevels: number,
): { next: SaveData; isNewBestInk: boolean; isNewBestStars: boolean } {
  const prev = save.records[levelIndex];
  const isNewBestInk = !prev || inkRatio > prev.bestInk + 0.005;
  const isNewBestStars = !prev || stars > prev.stars;
  const updatedRecord: LevelRecord = {
    stars: prev ? (Math.max(prev.stars, stars) as 1 | 2 | 3) : stars,
    bestInk: prev ? Math.max(prev.bestInk, inkRatio) : inkRatio,
    clears: (prev?.clears ?? 0) + 1,
  };
  const next: SaveData = {
    ...save,
    unlockedMax: Math.min(totalLevels, Math.max(save.unlockedMax, levelIndex + 1)),
    records: {
      ...save.records,
      [levelIndex]: updatedRecord,
    },
  };
  persistSave(next);
  return { next, isNewBestInk, isNewBestStars };
}

export function resetSaveData(): SaveData {
  const fresh = defaultSave();
  persistSave(fresh);
  return fresh;
}
