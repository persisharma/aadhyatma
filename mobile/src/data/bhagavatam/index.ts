import selections from './chapters-manifest.json';
import edition from './edition-manifest.json';
import { loadBhagavatamAdhyayas } from './edition-loaders';
import type { GitaChapter, GitaChapterSummary, GitaVerse } from '../gita';

export const BHAGAVATAM_ID = 'srimad-bhagavatam';
export const bhagavatamTitleHi = 'श्रीमद्भागवतम्';
export const bhagavatamTitleEn = 'Śrīmad Bhāgavatam';

type BhagavatamReading = GitaChapterSummary & {
  scriptureChapter: { canto: number; chapter: number };
  verseNumbers: readonly number[];
};

// Chapters 1–6 and their positional verse indices are persisted by earlier builds.
export const bhagavatamSelections: readonly BhagavatamReading[] = selections;
export const bhagavatamAdhyayas: readonly BhagavatamReading[] = edition.chapters;
export const bhagavatamChaptersManifest = [...bhagavatamSelections, ...bhagavatamAdhyayas];
export const bhagavatamSkandhas = edition.skandhaChapterCounts.map((_, index) =>
  bhagavatamAdhyayas.filter(reading => reading.scriptureChapter.canto === index + 1),
);
export const bhagavatamSkandhaCount = bhagavatamSkandhas.length;
export const bhagavatamReadingCount = bhagavatamAdhyayas.length;
export const bhagavatamEditionVerseCount = bhagavatamAdhyayas.reduce((count, reading) => count + reading.verseCount, 0);
export const bhagavatamVerseCount = bhagavatamEditionVerseCount
  + bhagavatamSelections.reduce((count, reading) => count + reading.verseCount, 0);

const readingsByScriptureChapter = new Map(bhagavatamAdhyayas.map(reading => [
  `${reading.scriptureChapter.canto}.${reading.scriptureChapter.chapter}`, reading,
]));

type VerseBody = Omit<GitaVerse, 'id' | 'chapter' | 'scriptureRef'>;
const loadReadings: readonly (() => VerseBody[])[] = [
  () => require('./reading-01.json') as VerseBody[],
  () => require('./reading-02.json') as VerseBody[],
  () => require('./reading-03.json') as VerseBody[],
  () => require('./reading-04.json') as VerseBody[],
  () => require('./reading-05.json') as VerseBody[],
  () => require('./reading-06.json') as VerseBody[],
];
const cache = new Map<number, GitaChapter>();

export type BhagavatamPassage = readonly [number, string[], string[]];

function getAdhyayaVerses(chapter: number): VerseBody[] {
  const passages: BhagavatamPassage[] = loadBhagavatamAdhyayas[chapter - bhagavatamSelections.length - 1]();
  return passages.map(([number, sanskrit, transliteration]) => ({
    number, sanskrit, transliteration, meaningHi: '', meaningEn: '', commentaryHi: [], commentaryEn: [],
  }));
}

/** Resolve an exact canonical verse, preserving the existing curated destinations. */
export function bhagavatamVerseTarget(ref: string) {
  if (!/^\d+\.\d+\.\d+$/.test(ref)) return undefined;
  const [canto, chapter, verse] = ref.split('.').map(Number);
  // Prefer the existing reading for canonical references it already supports.
  const selected = bhagavatamSelections.find(reading => reading.scriptureChapter.canto === canto
    && reading.scriptureChapter.chapter === chapter && reading.verseNumbers.includes(verse));
  const reading = selected ?? readingsByScriptureChapter.get(`${canto}.${chapter}`);
  const initialIndex = reading?.verseNumbers.indexOf(verse) ?? -1;
  return reading && initialIndex >= 0 ? { chapter: reading.chapter, initialIndex } : undefined;
}

export function getBhagavatamVerseReference(chapter: number | undefined, verseIndex: number): string | undefined {
  const reading = bhagavatamChaptersManifest[(chapter ?? 0) - 1];
  const number = reading?.verseNumbers[verseIndex];
  if (number == null) return undefined;
  const scripture = reading.scriptureChapter;
  return `${scripture.canto}.${scripture.chapter}.${number}`;
}

export function getBhagavatamChapter(chapter: number): GitaChapter {
  const existing = cache.get(chapter);
  if (existing) return existing;
  const reading = bhagavatamChaptersManifest[chapter - 1];
  if (!reading) throw new Error(`Bhāgavatam reading ${chapter} does not exist`);
  const selected = chapter <= bhagavatamSelections.length;
  const source = selected ? loadReadings[chapter - 1]() : getAdhyayaVerses(chapter);
  if (source.length !== reading.verseCount || source.some((verse, index) => verse.number !== reading.verseNumbers[index])) {
    throw new Error(`Bhāgavatam reading ${chapter} does not match the selected verses`);
  }
  const verses = source.map((verse, index) => {
    const scriptureRef = getBhagavatamVerseReference(chapter, index)!;
    const id = `sb-${scriptureRef.replace(/\./g, '-')}`;
    return { ...verse, chapter, scriptureRef, id: selected ? id : `full-${id}` };
  });
  const result: GitaChapter = { ...reading, verses };
  // Search and the reader can share recent parsed chapters without pinning the entire book.
  if (cache.size >= 8) cache.delete(cache.keys().next().value!);
  cache.set(chapter, result);
  return result;
}
