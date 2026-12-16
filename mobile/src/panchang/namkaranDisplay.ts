import type { Lang } from '@/data/gita/language';
import type { NameRecord } from '@/data/namkaran/types';
import { meaningByLang } from '@/utils/localize';
import { transliterateDevanagari } from '@/utils/transliterate';

// Only literal sounds and names change script. Never use this for a gloss,
// sentence, chart owner, or the clipboard value.
export function namkaranSound(lang: Lang, sound: string) {
  return lang === 'hi' || lang === 'en' ? sound : transliterateDevanagari(sound, lang);
}

export function namkaranMeaning(lang: Lang, name: NameRecord) {
  if (lang !== 'hi' && lang !== 'en' && name.regionalMeaning) return name.regionalMeaning[lang];
  return meaningByLang(lang, name.meaningHi, name.meaningEn);
}
