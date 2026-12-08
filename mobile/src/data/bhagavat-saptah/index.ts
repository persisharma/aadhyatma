import days from './days.json';
import { bhagavatamChaptersManifest } from '../bhagavatam';
import { verseLinesByLang } from '@/utils/localize';

export const SAPTAH_ID = 'bhagavat-saptah';
export const saptahDays = days;
export const saptahTitle = { hi: 'भागवत कथा सप्ताह', en: 'Bhagavat Katha Saptah' };

type Passage = { hi: string[]; en: string[] };
export type KathaBlock = Passage & (
  { kind: 'narration' } | { kind: 'shloka'; ref: string; labelHi: string; path: string }
);
type Story = {
  id: string; titleHi: string; titleEn: string; rangeHi: string;
  sourcePath: string; art?: string; blocks: KathaBlock[];
};
export type SaptahStory = Story & { bodyHi: string[]; bodyEn: string[] };

const loaders: (() => Story[])[] = [
  () => require('./day-1.json'), () => require('./day-2.json'),
  () => require('./day-3.json'), () => require('./day-4.json'),
  () => require('./day-5.json'), () => require('./day-6.json'),
  () => require('./day-7.json'),
];
const cache = new Map<number, SaptahStory[]>();

export function storiesForDay(day: number): SaptahStory[] {
  const cached = cache.get(day);
  if (cached) return cached;
  const stories = loaders[day - 1]?.().map(story => ({
    ...story,
    bodyHi: story.blocks.flatMap(block => block.hi),
    bodyEn: story.blocks.flatMap(block => block.kind === 'shloka'
      ? [...verseLinesByLang('en', block.hi, block.en)] : block.en),
  })) ?? [];
  cache.set(day, stories);
  return stories;
}

export function selectedVerseTarget(ref: string) {
  const [canto, chapter, verse] = ref.split('.').map(Number);
  const reading = bhagavatamChaptersManifest.find(({ scriptureChapter, verseNumbers }) =>
    scriptureChapter.canto === canto && scriptureChapter.chapter === chapter && verseNumbers.includes(verse));
  return reading && { chapter: reading.chapter, initialIndex: reading.verseNumbers.indexOf(verse) };
}
