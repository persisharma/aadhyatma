import type { Lang } from '@/data/gita/language';
import { paginateProse } from '@/utils/shareCardPages';
import { vratKathaShareable } from '@/utils/shareContent';
import { kathaParagraphs, kathaTitle } from './kathaLanguage';
import type { KathaContentEntry } from './types';

export function localizedKathaShareable(katha: KathaContentEntry, index: number) {
  const content = vratKathaShareable(katha, index);
  if (katha.languageAvailability !== 'four-language') return content;
  const section = katha.sections[Math.max(0, Math.min(index, katha.sections.length - 1))];
  for (const scope of content.scopes) {
    const whole = scope.id === 'whole';
    function prepare(lang: Lang) {
      const title = kathaTitle(lang, whole ? katha : section);
      const parts = whole ? katha.sections : [section];
      const blocks = parts.flatMap(part => [
        ...(whole ? [{ kind: 'heading' as const, text: kathaTitle(lang, part) }] : []),
        ...kathaParagraphs(lang, part).map(text => ({ kind: 'para' as const, text })),
      ]);
      const label = { hi: scope.labelHi, en: scope.labelEn, gu: whole ? 'આખી કથા' : 'આ પ્રસંગ',
        kn: whole ? 'ಪೂರ್ಣ ಕಥೆ' : 'ಈ ಭಾಗ', mr: whole ? 'संपूर्ण कथा' : 'हा भाग',
        te: whole ? 'పూర్తి కథ' : 'ఈ భాగం' }[lang];
      return { label, header: whole ? title : kathaTitle(lang, katha) + ' · ' + title,
        firstLine: title, pages: paginateProse({ lang, title, blocks }).pages };
    }
    scope.prepared = { hi: prepare('hi'), en: prepare('en'), gu: prepare('gu'),
      kn: prepare('kn'), mr: prepare('mr'), te: prepare('te') };
  }
  return content;
}
