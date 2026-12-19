import type { Lang } from '@/data/gita/language';
import type { Graha } from '@/panchang/kundali';
import { GRAHA_BHAVA_READINGS } from '@/panchang/grahaReadingContent';

const index = { gu: 0, kn: 1, mr: 2, te: 3 } as const;

export function regionalGrahaBullets(
  lang: Lang, graha: Graha, house: number,
  givesHi: readonly string[], givesEn: readonly string[],
  careHi: readonly string[], careEn: readonly string[],
) {
  if (lang === 'hi' || lang === 'en') return;
  const { readings }: typeof import('./regionalGrahaBulletData') = require('./regionalGrahaBulletData');
  const row = readings[graha]?.[house - 1];
  const source = GRAHA_BHAVA_READINGS[graha]?.[house - 1];
  if (!source || !row || row.length !== source.givesHi.length + source.careHi.length) return;
  // The guide renders only the first caution. A saved report can carry
  // different text, so check both languages before using the translation.
  const matches = (actual: readonly string[], original: readonly string[]) =>
    actual.every((line, n) => line === original[n]);
  if (givesHi.length !== source.givesHi.length || givesEn.length !== source.givesEn.length ||
      !careHi.length || careHi.length !== careEn.length ||
      !matches(givesHi, source.givesHi) || !matches(givesEn, source.givesEn) ||
      !matches(careHi, source.careHi) || !matches(careEn, source.careEn)) return;
  const values = row.map(line => line[index[lang]]);
  return { gives: values.slice(0, givesHi.length), care: values.slice(givesHi.length, givesHi.length + careHi.length) };
}
