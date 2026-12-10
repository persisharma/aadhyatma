import type { ReadingProgress } from '@/contexts/ReadingProgressContext';
import { BHAGAVATAM_ID, getBhagavatamVerseReference } from '@/data/bhagavatam';
import { formatVishnuLocation } from '@/data/vishnu-sahasranama';
import { kathaChapters, KATHA_VACHAN } from '@/data/katha-vachan';

export function formatLocation(progress: ReadingProgress): { hi: string; en: string; mr?: string } {
  const verseNum = progress.verseIndex + 1;
  switch (progress.sourceId) {
    case 'hanuman-chalisa':
    case 'shiv-chalisa':
    case 'durga-chalisa':
    case 'ganesh-chalisa':
      return { hi: `पद ${verseNum}`, en: `Verse ${verseNum}` };
    case 'bhagavat-saptah':
      return { hi: `दिन ${progress.chapter} · प्रसंग ${verseNum}`, en: `Day ${progress.chapter} · Story ${verseNum}`, mr: `दिवस ${progress.chapter} · प्रसंग ${verseNum}` };
    case KATHA_VACHAN: {
      const chapter = kathaChapters[(progress.chapter ?? 0) - 1];
      if (!chapter || progress.verseIndex < 0 || verseNum > chapter.verseCount) {
        return { hi: 'कथा वाचन', en: 'Katha Vachan' };
      }
      const number = chapter.firstStory + progress.verseIndex;
      return { hi: `खंड ${chapter.chapter} · कथा ${number}`, en: `Chapter ${chapter.chapter} · Katha ${number}` };
    }
    case 'garud-puran':
      return {
        hi: `पाठ ${progress.chapter} · पृष्ठ ${verseNum}`,
        en: `Reading ${progress.chapter} · Page ${verseNum}`,
      };
    case 'bhagavad-gita':
      return {
        hi: `अध्याय ${progress.chapter} · श्लोक ${verseNum}`,
        en: `Chapter ${progress.chapter} · Verse ${verseNum}`,
      };
    case BHAGAVATAM_ID: {
      const reference = getBhagavatamVerseReference(progress.chapter, progress.verseIndex);
      return reference ? { hi: `श्लोक ${reference}`, en: `Verse ${reference}` } : { hi: 'चयनित पाठ', en: 'Selected reading', mr: 'निवडक पाठ' };
    }
    case 'sundarkand':
      return {
        hi: `सर्ग ${progress.chapter} · पद ${verseNum}`,
        en: `Sarga ${progress.chapter} · Verse ${verseNum}`,
      };
    case 'vishnu-sahasranama':
      return formatVishnuLocation(progress.chapter, progress.verseIndex);
    case 'shiva-strotam':
    case 'durga-stotram':
    case 'ganesh-stotram':
    case 'hanuman-ashtak':
    case 'ram-stuti':
      return {
        hi: `स्तोत्र ${progress.chapter} · पद ${verseNum}`,
        en: `Stotram ${progress.chapter} · Verse ${verseNum}`,
      };
    case 'ramcharitmanas':
      return {
        hi: `काण्ड ${progress.chapter} · पद ${verseNum}`,
        en: `Kanda ${progress.chapter} · Verse ${verseNum}`,
      };
    case 'valmiki-ramayan':
      return {
        hi: `काण्ड ${progress.chapter} · श्लोक ${verseNum}`,
        en: `Kanda ${progress.chapter} · Shloka ${verseNum}`,
      };
    case 'om-jai-jagdish':
    case 'hanuman-aarti':
    case 'sankat-mochan':
    case 'jai-ganesh-deva':
    case 'om-jai-shiv-omkara':
    case 'jai-ambe-gauri':
    case 'aarti-kunj-bihari':
      return { hi: `पद ${verseNum}`, en: `Verse ${verseNum}` };
    default:
      return { hi: `पद ${verseNum}`, en: `Verse ${verseNum}` };
  }
}
