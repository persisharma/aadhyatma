import type { Lang, ReadingOptions } from '@/data/gita/language';
import { readingFor } from '@/components/study/reading';
import { toReadableVerse } from './verseAdapter';
import { buildVerseScript, type BuildScriptOptions, type ReadAloudChunk } from './verseScript';

// Only readers that render the same independent script/meaning choices opt in.
// A null transition ends the session; an empty intro remains skippable.
export function readerScript(
  item: unknown, lang: Lang, options: BuildScriptOptions, reading?: ReadingOptions,
): ReadAloudChunk[] | null {
  const verse = toReadableVerse(item);
  if (!verse) return null;
  if (verse.kind !== 'verse') return buildVerseScript(verse, lang, options);
  if (!reading) return buildVerseScript(verse, lang, {
    ...options, resolvedMeaning: options.readMeaning ? readingFor(verse, lang).meaning : undefined,
  });
  const { script, actual, meaning } = readingFor(verse, lang, reading);
  const lines = buildVerseScript(verse, script, { ...options, readMeaning: false, readCommentary: false });
  const chunks: ReadAloudChunk[] = lines.map(line => ({ ...line, language: script }));
  if (!options.readMeaning && !options.readCommentary) return chunks;
  // Resolve a missing regional meaning independently for each page. Preserve
  // the original language fields for commentary, and never repeat recitation.
  const prose = buildVerseScript({ ...verse, deva: [], latin: [] }, actual, {
    ...options, resolvedMeaning: meaning,
  });
  for (const chunk of prose) {
    chunks.push({ ...chunk, language: actual, id: chunk.part + '-' + chunks.length });
  }
  return chunks;
}
