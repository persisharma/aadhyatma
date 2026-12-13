import manifest from './chapters-manifest.json';

export const KATHA_VACHAN = 'katha-vachan';
export const kathaChapters = manifest;
export const kathaCount = manifest.reduce((total, chapter) => total + chapter.verseCount, 0);

export type KathaStory = {
  id: string;
  titleHi: string;
  bodyHi: string[];
  verseIndex?: number;
  verseRef?: string;
  reference: string;
};

// Only the selected group is parsed on reader entry. The catalog imports the manifest.
const loaders: (() => { stories: KathaStory[] })[] = [
  () => require('./chapter-01.json'),
  () => require('./chapter-02.json'),
  () => require('./chapter-03.json'),
  () => require('./chapter-04.json'),
  () => require('./chapter-05.json'),
  () => require('./chapter-06.json'),
  () => require('./chapter-07.json'),
  () => require('./chapter-08.json'),
  () => require('./chapter-09.json'),
  () => require('./chapter-10.json'),
  () => require('./chapter-11.json'),
  () => require('./chapter-12.json'),
  () => require('./chapter-13.json'),
  () => require('./chapter-14.json'),
  () => require('./chapter-15.json'),
  () => require('./chapter-16.json'),
  () => require('./chapter-17.json'),
  () => require('./chapter-18.json'),
  () => require('./chapter-19.json'),
];

export function getKathaChapter(chapter: number) {
  const load = loaders[chapter - 1];
  if (!load) throw new RangeError('Unknown katha chapter');
  // Only manuscript fields may reach narration, search, sharing or renderers,
  // even in tools that load the editorial JSON without Metro.
  const stories = load().stories.map(({ id, titleHi, bodyHi, verseIndex, verseRef, reference }) =>
    ({ id, titleHi, bodyHi, verseIndex, verseRef, reference }));
  return { ...manifest[chapter - 1], stories };
}
