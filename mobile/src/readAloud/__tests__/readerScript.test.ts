import { readerScript } from '../readerScript';
import { readingFor } from '@/components/study/reading';
import type { Lang } from '@/data/gita/language';
const opts = { readMeaning: true, readCommentary: true, maxChars: 500 };
const verse = {
  lines: ['राम'], linesEn: ['Rama'], meaningHi: 'शान्ति', meaningEn: 'Peace',
  meaningGu: 'શાંતિ', meaningKn: 'ಶಾಂತಿ', meaningMr: 'शांतता', meaningTe: 'శాంతి',
};

test.each<Lang>(['hi','en','gu','kn','mr','te'])('reading and playback use the chosen %s meaning', meaning => {
  const reading = { script: 'hi', meaning, fallback: 'en' } as const;
  const chunks = readerScript(verse, 'te', opts, reading)!;
  expect(chunks.map(c => c.language)).toEqual(['hi', meaning]);
  expect(chunks[1].text).toBe(readingFor(verse, 'te', reading).meaning);
  expect(chunks.map(c => c.part)).toEqual(['verse','meaning']);
});
test('a missing meaning changes just the prose voice and preserves chapter boundaries', () => {
  const reading = { script: 'hi', meaning: 'te', fallback: 'en' } as const;
  const item = { ...verse, meaningTe: undefined };
  expect(readerScript(item, 'gu', opts, reading)?.[1]).toMatchObject({language:'en',text:'Peace'});
  expect(readerScript(item, 'gu', {...opts, readMeaning:false}, reading)).toHaveLength(1);
  expect(readerScript({__type:'transition'}, 'gu', opts, reading)).toBeNull();
});
