import manifest from './chapters-manifest.json';

export const KATHA_VACHAN = 'katha-vachan';
export const kathaChapters = manifest;
export const kathaCount = manifest.reduce((total, chapter) => total + chapter.verseCount, 0);

export type KathaLanguage = 'hi' | 'gu' | 'kn' | 'mr' | 'te';
type Regional = Exclude<KathaLanguage, 'hi'>;
type Edition = Record<Regional, { body: string[]; reference: string }>;

type Manuscript = {
  id: string;
  titleHi: string;
  bodyHi: string[];
  verseIndex?: number;
  verseRef?: string;
  reference: string;
};

export type KathaStory = Manuscript & {
  bodyGu: string[]; bodyKn: string[]; bodyMr: string[]; bodyTe: string[];
  references: Record<Regional, string>;
};

export function kathaBody(story: KathaStory, lang: KathaLanguage): string[] {
  return { hi: story.bodyHi, gu: story.bodyGu, kn: story.bodyKn, mr: story.bodyMr, te: story.bodyTe }[lang];
}

export function kathaReference(story: KathaStory, lang: KathaLanguage): string {
  return lang === 'hi' ? story.reference : story.references[lang];
}

// Only the selected group is parsed on reader entry. The catalog imports the manifest.
const loaders: (() => { stories: Manuscript[]; editions: Record<string, Edition> })[] = [
  () => ({ ...require('./chapter-01.json'), editions: require('./regional-01.json') }),
  () => ({ ...require('./chapter-02.json'), editions: require('./regional-02.json') }),
  () => ({ ...require('./chapter-03.json'), editions: require('./regional-03.json') }),
  () => ({ ...require('./chapter-04.json'), editions: require('./regional-04.json') }),
  () => ({ ...require('./chapter-05.json'), editions: require('./regional-05.json') }),
  () => ({ ...require('./chapter-06.json'), editions: require('./regional-06.json') }),
  () => ({ ...require('./chapter-07.json'), editions: require('./regional-07.json') }),
  () => ({ ...require('./chapter-08.json'), editions: require('./regional-08.json') }),
  () => ({ ...require('./chapter-09.json'), editions: require('./regional-09.json') }),
  () => ({ ...require('./chapter-10.json'), editions: require('./regional-10.json') }),
  () => ({ ...require('./chapter-11.json'), editions: require('./regional-11.json') }),
  () => ({ ...require('./chapter-12.json'), editions: require('./regional-12.json') }),
  () => ({ ...require('./chapter-13.json'), editions: require('./regional-13.json') }),
  () => ({ ...require('./chapter-14.json'), editions: require('./regional-14.json') }),
  () => ({ ...require('./chapter-15.json'), editions: require('./regional-15.json') }),
  () => ({ ...require('./chapter-16.json'), editions: require('./regional-16.json') }),
  () => ({ ...require('./chapter-17.json'), editions: require('./regional-17.json') }),
  () => ({ ...require('./chapter-18.json'), editions: require('./regional-18.json') }),
  () => ({ ...require('./chapter-19.json'), editions: require('./regional-19.json') }),
];

export function getKathaChapter(chapter: number) {
  const load = loaders[chapter - 1];
  if (!load) throw new RangeError('Unknown katha chapter');
  // Only manuscript fields may reach narration, search, sharing or renderers,
  // even in tools that load the editorial JSON without Metro.
  const { stories: manuscript, editions } = load();
  const stories = manuscript.map(({ id, titleHi, bodyHi, verseIndex, verseRef, reference }): KathaStory => {
    const edition = editions[id];
    // The edition stores prose only. Insert the manuscript's exact quotation once.
    const body = (lang: Regional) => {
      const paragraphs = [...edition[lang].body];
      if (verseIndex !== undefined) paragraphs.splice(verseIndex, 0, bodyHi[verseIndex]);
      return paragraphs;
    };
    return {
      id, titleHi, bodyHi, verseIndex, verseRef, reference,
      bodyGu: body('gu'), bodyKn: body('kn'), bodyMr: body('mr'), bodyTe: body('te'),
      references: {
        gu: edition.gu.reference, kn: edition.kn.reference,
        mr: edition.mr.reference, te: edition.te.reference,
      },
    };
  });
  return { ...manifest[chapter - 1], stories };
}
