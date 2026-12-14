import manifest from './chapters-manifest.json';
import { assertChapterMatchesManifest } from '../chapterInvariants';

export type RamcharitmanasVerse = {
  id: string;
  section: 'doha' | 'chaupai' | 'sortha' | 'chhand' | 'shloka';
  stanza: number;
  numInSection: number;
  subSuffix: string;
  labelHi: string;
  labelEn: string;
  lines: string[];
  linesEn: string[];
  meaningHi: string;
  meaningEn: string;
  meaningGu?: string;
  meaningKn?: string;
  meaningMr?: string;
  meaningTe?: string;
};

export type RamcharitmanasChapter = {
  chapter: number;
  titleHi: string;
  titleEn: string;
  verseCount: number;
  verses: RamcharitmanasVerse[];
};

export type RamcharitmanasChapterSummary = {
  kanda: number;
  part: number;
  first: number;
  last: number;
  chapter: number;
  titleHi: string;
  titleEn: string;
  verseCount: number;
};

export const ramcharitmanasTitleHi = 'रामचरितमानस';
export const ramcharitmanasTitleEn = 'Ramcharitmanas';

export const ramcharitmanasChaptersManifest: readonly RamcharitmanasChapterSummary[] =
  manifest as RamcharitmanasChapterSummary[];

/**
 * Chapter payloads behind `require()` thunks — the launch path must be able
 * to read this corpus's MANIFEST (title, verse count) without evaluating its
 * verses. `routine/chapters.ts` and `texts.ts` do exactly that, and importing
 * the payloads here put the whole corpus on every cold start.
 *
 * Same shape as `gita/index.ts`. Metro caches each module, so repeat reads of
 * a chapter are free; the first read of each pays once.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const ramcharitmanasChaptersLoaders: readonly (() => RamcharitmanasChapter)[] = [
  () => require('./chapter-01.json') as RamcharitmanasChapter,
  () => require('./chapter-02.json') as RamcharitmanasChapter,
  () => require('./chapter-03.json') as RamcharitmanasChapter,
  () => require('./chapter-04.json') as RamcharitmanasChapter,
  () => require('./chapter-05.json') as RamcharitmanasChapter,
  () => require('./chapter-06.json') as RamcharitmanasChapter,
  () => require('./chapter-07.json') as RamcharitmanasChapter,
  () => require('./chapter-08.json') as RamcharitmanasChapter,
  () => require('./chapter-09.json') as RamcharitmanasChapter,
  () => require('./chapter-10.json') as RamcharitmanasChapter,
  () => require('./chapter-11.json') as RamcharitmanasChapter,
  () => require('./chapter-12.json') as RamcharitmanasChapter,
  () => require('./chapter-13.json') as RamcharitmanasChapter,
  () => require('./chapter-14.json') as RamcharitmanasChapter,
  () => require('./chapter-15.json') as RamcharitmanasChapter,
  () => require('./chapter-16.json') as RamcharitmanasChapter,
  () => require('./chapter-17.json') as RamcharitmanasChapter,
  () => require('./chapter-18.json') as RamcharitmanasChapter,
  () => require('./chapter-19.json') as RamcharitmanasChapter,
  () => require('./chapter-20.json') as RamcharitmanasChapter,
  () => require('./chapter-21.json') as RamcharitmanasChapter,
  () => require('./chapter-22.json') as RamcharitmanasChapter,
  () => require('./chapter-23.json') as RamcharitmanasChapter,
  () => require('./chapter-24.json') as RamcharitmanasChapter,
  () => require('./chapter-25.json') as RamcharitmanasChapter,
  () => require('./chapter-26.json') as RamcharitmanasChapter,
  () => require('./chapter-27.json') as RamcharitmanasChapter,
  () => require('./chapter-28.json') as RamcharitmanasChapter,
  () => require('./chapter-29.json') as RamcharitmanasChapter,
  () => require('./chapter-30.json') as RamcharitmanasChapter,
  () => require('./chapter-31.json') as RamcharitmanasChapter,
  () => require('./chapter-32.json') as RamcharitmanasChapter,
  () => require('./chapter-33.json') as RamcharitmanasChapter,
  () => require('./chapter-34.json') as RamcharitmanasChapter,
  () => require('./chapter-35.json') as RamcharitmanasChapter,
  () => require('./chapter-36.json') as RamcharitmanasChapter,
  () => require('./chapter-37.json') as RamcharitmanasChapter,
  () => require('./chapter-38.json') as RamcharitmanasChapter,
  () => require('./chapter-39.json') as RamcharitmanasChapter,
  () => require('./chapter-40.json') as RamcharitmanasChapter,
  () => require('./chapter-41.json') as RamcharitmanasChapter,
  () => require('./chapter-42.json') as RamcharitmanasChapter,
  () => require('./chapter-43.json') as RamcharitmanasChapter,
  () => require('./chapter-44.json') as RamcharitmanasChapter,
  () => require('./chapter-45.json') as RamcharitmanasChapter,
  () => require('./chapter-46.json') as RamcharitmanasChapter,
  () => require('./chapter-47.json') as RamcharitmanasChapter,
  () => require('./chapter-48.json') as RamcharitmanasChapter,
  () => require('./chapter-49.json') as RamcharitmanasChapter,
  () => require('./chapter-50.json') as RamcharitmanasChapter,
  () => require('./chapter-51.json') as RamcharitmanasChapter,
  () => require('./chapter-52.json') as RamcharitmanasChapter,
  () => require('./chapter-53.json') as RamcharitmanasChapter,
  () => require('./chapter-54.json') as RamcharitmanasChapter,
  () => require('./chapter-55.json') as RamcharitmanasChapter,
  () => require('./chapter-56.json') as RamcharitmanasChapter,
  () => require('./chapter-57.json') as RamcharitmanasChapter,
  () => require('./chapter-58.json') as RamcharitmanasChapter,
  () => require('./chapter-59.json') as RamcharitmanasChapter,
  () => require('./chapter-60.json') as RamcharitmanasChapter,
  () => require('./chapter-61.json') as RamcharitmanasChapter,
  () => require('./chapter-62.json') as RamcharitmanasChapter,
  () => require('./chapter-63.json') as RamcharitmanasChapter,
  () => require('./chapter-64.json') as RamcharitmanasChapter,
  () => require('./chapter-65.json') as RamcharitmanasChapter,
  () => require('./chapter-66.json') as RamcharitmanasChapter,
  () => require('./chapter-67.json') as RamcharitmanasChapter,
  () => require('./chapter-68.json') as RamcharitmanasChapter,
  () => require('./chapter-69.json') as RamcharitmanasChapter,
  () => require('./chapter-70.json') as RamcharitmanasChapter,
  () => require('./chapter-71.json') as RamcharitmanasChapter,
  () => require('./chapter-72.json') as RamcharitmanasChapter,
  () => require('./chapter-73.json') as RamcharitmanasChapter,
  () => require('./chapter-74.json') as RamcharitmanasChapter,
  () => require('./chapter-75.json') as RamcharitmanasChapter,
  () => require('./chapter-76.json') as RamcharitmanasChapter,
  () => require('./chapter-77.json') as RamcharitmanasChapter,
  () => require('./chapter-78.json') as RamcharitmanasChapter,
  () => require('./chapter-79.json') as RamcharitmanasChapter,
  () => require('./chapter-80.json') as RamcharitmanasChapter,
  () => require('./chapter-81.json') as RamcharitmanasChapter,
  () => require('./chapter-82.json') as RamcharitmanasChapter,
  () => require('./chapter-83.json') as RamcharitmanasChapter,
  () => require('./chapter-84.json') as RamcharitmanasChapter,
  () => require('./chapter-85.json') as RamcharitmanasChapter,
  () => require('./chapter-86.json') as RamcharitmanasChapter,
  () => require('./chapter-87.json') as RamcharitmanasChapter,
  () => require('./chapter-88.json') as RamcharitmanasChapter,
  () => require('./chapter-89.json') as RamcharitmanasChapter,
  () => require('./chapter-90.json') as RamcharitmanasChapter,
  () => require('./chapter-91.json') as RamcharitmanasChapter,
  () => require('./chapter-92.json') as RamcharitmanasChapter,
  () => require('./chapter-93.json') as RamcharitmanasChapter,
  () => require('./chapter-94.json') as RamcharitmanasChapter,
  () => require('./chapter-95.json') as RamcharitmanasChapter,
  () => require('./chapter-96.json') as RamcharitmanasChapter,
  () => require('./chapter-97.json') as RamcharitmanasChapter,
  () => require('./chapter-98.json') as RamcharitmanasChapter,
  () => require('./chapter-99.json') as RamcharitmanasChapter,
  () => require('./chapter-100.json') as RamcharitmanasChapter,
  () => require('./chapter-101.json') as RamcharitmanasChapter,
  () => require('./chapter-102.json') as RamcharitmanasChapter,
  () => require('./chapter-103.json') as RamcharitmanasChapter,
  () => require('./chapter-104.json') as RamcharitmanasChapter,
  () => require('./chapter-105.json') as RamcharitmanasChapter,
  () => require('./chapter-106.json') as RamcharitmanasChapter,
  () => require('./chapter-107.json') as RamcharitmanasChapter,
  () => require('./chapter-108.json') as RamcharitmanasChapter,
  () => require('./chapter-109.json') as RamcharitmanasChapter,
];
/* eslint-enable @typescript-eslint/no-require-imports */

export const ramcharitmanasTotal = ramcharitmanasChaptersManifest.reduce(
  (sum, ch) => sum + ch.verseCount,
  0
);

const chapters = new Map<number, RamcharitmanasChapter>();

export function getRamcharitmanasChapter(chapter: number): RamcharitmanasChapter {
  const idx = chapter - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= ramcharitmanasChaptersLoaders.length) {
    throw new Error(`ramcharitmanas: chapter ${chapter} out of range (1-${ramcharitmanasChaptersLoaders.length})`);
  }
  const cached = chapters.get(chapter);
  if (cached) return cached;
  const raw = assertChapterMatchesManifest('ramcharitmanas', ramcharitmanasChaptersLoaders[idx](), ramcharitmanasChaptersManifest[idx]);
  // As with Valmiki, keep gaps explicit in editorial data. All surfaces
  // use the sourced Hindi meaning where no English rendering is available.
  const loaded = { ...raw, verses: raw.verses.map(v =>
    v.meaningEn.trim() ? v : { ...v, meaningEn: v.meaningHi },
  ) };
  chapters.set(chapter, loaded);
  return loaded;
}
