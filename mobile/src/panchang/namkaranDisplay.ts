import type { Lang } from '@/data/gita/language';
import type { NameRecord } from '@/data/namkaran/types';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang, meaningByLang } from '@/utils/localize';
import { transliterateDevanagari } from '@/utils/transliterate';

import { NAKSHATRA_NAMES_EN, NAKSHATRA_NAMES_HI } from './names';
import type { CharanaEntry } from './namkaranConvention';

// Only literal sounds and names change script. Never use this for a gloss,
// sentence, chart owner, or the clipboard value.
export function namkaranSound(lang: Lang, sound: string) {
  return lang === 'hi' || lang === 'en' ? sound : transliterateDevanagari(sound, lang);
}

export function namkaranMeaning(lang: Lang, name: NameRecord) {
  if (lang !== 'hi' && lang !== 'en' && name.regionalMeaning) return name.regionalMeaning[lang];
  return meaningByLang(lang, name.meaningHi, name.meaningEn);
}

/** Read out all offered sounds, including alternates, without the visual arrow or slash. */
export function namkaranEntryLabel(lang: Lang, entry: CharanaEntry, original: string, ...notes: string[]) {
  if (lang === 'hi' || lang === 'en') return original;
  const i = entry.nakshatraIndex;
  const star = contentByLang(lang, NAKSHATRA_NAMES_HI[i], NAKSHATRA_NAMES_EN[i]);
  return [
    dynamicLabel(lang, '', '', 'star', star, entry.pada),
    ...entry.syllables.map(s => namkaranSound(lang, s.hi)),
    ...notes,
  ].filter(Boolean).join('. ');
}

export function namkaranShortlistLabel(lang: Lang, name: NameRecord, shortlisted: boolean) {
  const original = shortlisted ? `Remove ${name.latin} from shortlist` : `Add ${name.latin} to shortlist`;
  return dynamicLabel(lang, original, original, shortlisted ? 'removeName' : 'addName', namkaranSound(lang, name.hi));
}
