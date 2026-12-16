import { regionalEdition } from './regionalEdition';
import type { Lang } from '../data/gita/language';

export type ReadingLanguage = Exclude<Lang, 'hi' | 'en'>;
type Table<T> = Record<string, Partial<Record<ReadingLanguage, T>>>;

// Both source editions and paragraph boundaries identify a passage. A change to
// either source invalidates the translation. Never match on an excerpt or index.
export function regionalText(lang: ReadingLanguage, hi: string, en: string): string | undefined {
  const table: Table<string> = require('../data/regional-prose/labels.json');
  return table[JSON.stringify([hi, en])]?.[lang] ?? regionalEdition(lang, 'label', hi, en);
}

// Load only one part when opening a reader. The partition is independent of
// source order and has no role in matching a passage.
const parts: (() => Table<readonly string[]>)[] = [
  () => require('../data/regional-prose/paragraphs-0.json'),
  () => require('../data/regional-prose/paragraphs-1.json'),
  () => require('../data/regional-prose/paragraphs-2.json'),
  () => require('../data/regional-prose/paragraphs-3.json'),
];

export function regionalParagraphs(lang: ReadingLanguage, hi: readonly string[], en: readonly string[]) {
  if (!hi.length && !en.length) return undefined;
  const load = parts[(hi[0] ?? '').length % parts.length];
  return load()[JSON.stringify([hi, en])]?.[lang] ?? regionalEdition(lang, 'paragraphs', hi, en);
}
