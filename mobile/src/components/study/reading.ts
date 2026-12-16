import type { Lang, ReadingOptions } from '@/data/gita/language';
import { regionalEdition } from '@/utils/regionalEdition';
import { meaningByLang } from '@/utils/localize';

type TextSource = {
  meaningHi: string;
  meaningEn: string;
  meaningGu?: string;
  meaningKn?: string;
  meaningMr?: string;
  meaningTe?: string;
};
export function readingFor(verse: TextSource, lang: Lang, options?: ReadingOptions) {
  const native = { gu: verse.meaningGu, kn: verse.meaningKn, mr: verse.meaningMr, te: verse.meaningTe };
  const script = options?.script ?? lang;
  const requested = options?.meaning ?? lang;
  const english = verse.meaningEn.trim() && verse.meaningEn !== verse.meaningHi;
  let actual = requested;
  if (options && requested !== 'hi' && requested !== 'en' && !native[requested]?.trim()) {
    native[requested] = regionalEdition(requested, 'meaning', verse.meaningHi, verse.meaningEn);
    if (!native[requested]) actual = options.fallback;
  }
  if (options && actual === 'en' && !english) actual = 'hi';
  if (options && actual === 'hi' && !verse.meaningHi.trim() && english) actual = 'en';
  return {
    script,
    actual,
    substituted: actual !== requested,
    meaning: meaningByLang(actual, verse.meaningHi, verse.meaningEn, native),
  };
}
