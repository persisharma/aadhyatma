import type { Lang } from '../gita/language';
import { regionalText } from '../../utils/regionalProse';
import { comicLanguage, type ComicBook, type ComicCopy, type ComicEpisode, type ComicPanel } from './index';

type Additional = 'mr' | 'te';
const additional = (language: Lang): language is Additional => language === 'mr' || language === 'te';
const availability = new WeakMap<ComicBook, Partial<Record<Additional, boolean>>>();

// The notice applies to the whole edition. Falling back per panel could silently
// switch scripts or speakers during a dialogue, so verify all copy together.
export function comicReadingLanguage(lang: Lang, book?: ComicBook): Lang {
  if (!book || !additional(lang)) return comicLanguage(lang);
  const cached = availability.get(book) ?? {};
  const has = (hi?: string | null, en?: string | null) =>
    (!hi && !en) || !!(hi && en && regionalText(lang, hi, en));
  cached[lang] ??= has(book.title.hi, book.title.en)
    && book.pages.every(page => has(page.title.hi, page.title.en))
    && book.episodes.every(episode => has(episode.hi.title, episode.en.title)
      && has(episode.hi.framing, episode.en.framing)
      && episode.panels.every(panel => (['narration', 'speaker', 'dialogue', 'note'] as const)
        .every(key => has(panel.hi[key], panel.en[key]))));
  availability.set(book, cached);
  return cached[lang] ? lang : comicLanguage(lang);
}

export function comicBookTitle(lang: Lang, book: ComicBook) {
  if (!additional(lang)) return book.title[lang];
  return regionalText(lang, book.title.hi, book.title.en) ?? book.title[comicLanguage(lang)];
}

export function comicEpisodeTitle(lang: Lang, episode: ComicEpisode) {
  if (!additional(lang)) return episode[lang].title;
  return regionalText(lang, episode.hi.title, episode.en.title) ?? episode[comicLanguage(lang)].title;
}

export function comicPanelCopy(lang: Lang, panel: ComicPanel): ComicCopy {
  if (!additional(lang)) return panel[lang];
  const fallback = panel[comicLanguage(lang)];
  const lookup = (key: keyof ComicCopy) => {
    const hi = panel.hi[key], en = panel.en[key];
    return hi && en ? regionalText(lang, hi, en) : undefined;
  };
  return {
    narration: lookup('narration') ?? fallback.narration,
    speaker: lookup('speaker') ?? fallback.speaker,
    dialogue: lookup('dialogue') ?? fallback.dialogue,
    note: lookup('note') ?? fallback.note,
  };
}
