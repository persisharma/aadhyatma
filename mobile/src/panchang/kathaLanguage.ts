import type { Lang } from '@/data/gita/language';
import { commentaryByLang, meaningByLang, pick } from '@/utils/localize';
import type { KathaContentEntry, KathaContentSection } from './types';

export function kathaTitle(lang: Lang, entry: Pick<KathaContentEntry, 'titleHi' | 'titleEn' | 'titleGu' | 'titleKn'>) {
  return meaningByLang(lang, entry.titleHi, entry.titleEn, { gu: entry.titleGu, kn: entry.titleKn });
}

export function kathaParagraphs(lang: Lang, section: KathaContentSection) {
  if (lang === 'gu' && section.bodyGu) return section.bodyGu;
  if (lang === 'kn' && section.bodyKn) return section.bodyKn;
  return commentaryByLang(lang, section.bodyHi, section.bodyEn);
}

export function readKathaLabel(lang: Lang, entry: KathaContentEntry) {
  const title = kathaTitle(lang, entry);
  return pick(lang, {
    hi: `कथा पढ़ें ${title}`, en: `Read katha ${title}`, gu: `કથા વાંચો ${title}`,
    kn: `ಕಥೆ ಓದಿ ${title}`, mr: `कथा वाचा ${title}`, te: `కథ చదవండి ${title}`,
  });
}
