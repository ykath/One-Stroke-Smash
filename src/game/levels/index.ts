import { CHAPTERS, type ChapterId, type LevelDef } from '../types';
import { CHAPTER_1 } from './chapter1';
import { CHAPTER_2 } from './chapter2';
import { CHAPTER_3 } from './chapter3';
import { CHAPTER_4 } from './chapter4';

export const LEVELS: LevelDef[] = [...CHAPTER_1, ...CHAPTER_2, ...CHAPTER_3, ...CHAPTER_4];

export { CHAPTERS };

export function getLevel(index: number): LevelDef {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index - 1))];
}

export function levelsInChapter(chapter: ChapterId): LevelDef[] {
  return LEVELS.filter((l) => l.chapter === chapter);
}
