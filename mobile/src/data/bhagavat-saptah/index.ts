import days from './days.json';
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

// Selected passages in the app's six Bhāgavatam readings. Author these by
// story identity so an edition URL never determines an in-app destination.
export const saptahRelatedVerse: Readonly<Partial<Record<string, string>>> = {
  'd2-p3': '4.8.55',
  'd3-p5': '7.8.17',
  'd4-p1': '8.3.2',
  'd5-p3': '10.9.15',
  'd5-p6': '10.25.20',
  'd7-p2': '10.81.5',
};
