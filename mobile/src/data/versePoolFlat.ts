import { regionalMeanings } from '@/utils/regionalMeanings';
import * as verseCounts from './verseCounts';
import type { PoolSegment, UniformVerse } from './versePool';

/**
 * Daily Bhakti's single-list sources: one verse list per text, no chapter
 * (ashtakams, suktams, kavachs, stutis). `versePool.ts` `require()`s this module
 * the first time the pool is used, so neither this registry nor `verseCounts.ts`
 * sits on the launch path, and each corpus loads through its own thunk only when
 * one of its verses is picked.
 *
 * Deliberately left out: chalisas and aartis (they keep their own readers but no
 * longer surface in the daily rotation), Garud Puran (rites after death — not a
 * morning devotional card), Gita Saar (re-presents Gita verses already pooled)
 * and `ram-aarti` (reuses the Ram Stuti content already pooled).
 */
type FlatVerse = {
  labelHi: string;
  labelEn: string;
  lines: string[];
  linesEn: string[];
  meaningHi: string;
  meaningEn: string;
  meaningGu?: string;
  meaningKn?: string;
  meaningMr?: string;
  meaningTe?: string;
};
type FlatSource = {
  id: string;
  length: number;
  load: () => readonly FlatVerse[];
};

const ashtakam = (id: string, length: number): FlatSource => ({
  id,
  length,
  load: () => (require('./ashtakam') as typeof import('./ashtakam')).getAshtakam(id).verses,
});
const suktam = (id: string, length: number): FlatSource => ({
  id,
  length,
  load: () => (require('./suktam') as typeof import('./suktam')).getSuktam(id).verses,
});
const kavacham = (id: string, length: number): FlatSource => ({
  id,
  length,
  load: () => (require('./kavacham') as typeof import('./kavacham')).getKavacham(id).verses,
});
const stuti = (id: string, length: number): FlatSource => ({
  id,
  length,
  load: () => (require('./stuti') as typeof import('./stuti')).getStuti(id).verses,
});

const FLAT_SOURCES: readonly FlatSource[] = [
  ashtakam('lingashtakam', verseCounts.lingashtakamTotal),
  ashtakam('madhurashtakam', verseCounts.madhurashtakamTotal),
  ashtakam('achyutashtakam', verseCounts.achyutashtakamTotal),
  ashtakam('mahalakshmi-ashtakam', verseCounts.mahalakshmiAshtakamTotal),
  ashtakam('surya-ashtakam', verseCounts.suryaAshtakamTotal),
  ashtakam('radhashtakam', verseCounts.radhashtakamTotal),
  ashtakam('subrahmanya-ashtakam', verseCounts.subrahmanyaAshtakamTotal),
  ashtakam('gangashtakam', verseCounts.gangashtakamTotal),
  ashtakam('bhavani-ashtakam', verseCounts.bhavaniAshtakamTotal),
  ashtakam('narasimha-ashtakam', verseCounts.narasimhaAshtakamTotal),
  ashtakam('datta-ashtakam', verseCounts.dattaAshtakamTotal),
  ashtakam('shani-ashtakam', verseCounts.shaniAshtakamTotal),
  ashtakam('kalika-ashtakam', verseCounts.kalikaAshtakamTotal),
  ashtakam('rudrashtakam', verseCounts.rudrashtakamTotal),
  suktam('devi-suktam', verseCounts.deviSuktamTotal),
  suktam('purusha-suktam', verseCounts.purushaSuktamTotal),
  suktam('narayana-suktam', verseCounts.narayanaSuktamTotal),
  kavacham('rama-raksha-stotra', verseCounts.ramaRakshaStotraTotal),
  kavacham('ganesha-kavacham', verseCounts.ganeshaKavachamTotal),
  kavacham('shiva-kavacham', verseCounts.shivaKavachamTotal),
  kavacham('durga-kavach', verseCounts.durgaKavachTotal),
  stuti('krishna-stuti', verseCounts.krishnaStutiTotal),
  stuti('durga-stuti-arjuna', verseCounts.durgaStutiArjunaTotal),
  stuti('kubera-stotram', verseCounts.kuberaStotramTotal),
  stuti('navagraha-stotram', verseCounts.navagrahaStotramTotal),
  // Append only: the earlier Daily Bhakti pool offsets remain stable.
  stuti('kabir-bhakti-dohe', verseCounts.kabirBhaktiDoheTotal),
  stuti('rahim-bhakti-dohe', verseCounts.rahimBhaktiDoheTotal),

  stuti('parshuram-stotram', verseCounts.parshuramStotramTotal),
  kavacham('durga-devi-kavacham', verseCounts.durgaDeviKavachamTotal),
  stuti('durga-saptashati-chapter-1', verseCounts.durgaSaptashatiChapterOneTotal),
  stuti('kanakadhara-stotram', verseCounts.kanakadharaStotramTotal),
  suktam('shri-suktam', verseCounts.shriSuktamTotal),
  ashtakam('kalabhairav-ashtakam', verseCounts.kalabhairavAshtakamTotal),
  stuti('hanuman-bahuk', verseCounts.hanumanBahukTotal),
  stuti('durga-argala-stotram', verseCounts.durgaArgalaTotal),
  stuti('durga-kilak-stotram', verseCounts.durgaKilakTotal),
  stuti('durga-saptashati-chapter-2', verseCounts.durgaSaptashatiChapter2Total),
  stuti('durga-saptashati-chapter-3', verseCounts.durgaSaptashatiChapter3Total),
  stuti('durga-saptashati-chapter-4', verseCounts.durgaSaptashatiChapter4Total),
  stuti('durga-saptashati-chapter-5', verseCounts.durgaSaptashatiChapter5Total),
  stuti('durga-saptashati-chapter-6', verseCounts.durgaSaptashatiChapter6Total),
  stuti('durga-saptashati-chapter-7', verseCounts.durgaSaptashatiChapter7Total),
  stuti('durga-saptashati-chapter-8', verseCounts.durgaSaptashatiChapter8Total),
  stuti('durga-saptashati-chapter-9', verseCounts.durgaSaptashatiChapter9Total),
  stuti('durga-saptashati-chapter-10', verseCounts.durgaSaptashatiChapter10Total),
  stuti('durga-saptashati-chapter-11', verseCounts.durgaSaptashatiChapter11Total),
  stuti('durga-saptashati-chapter-12', verseCounts.durgaSaptashatiChapter12Total),
  stuti('durga-saptashati-chapter-13', verseCounts.durgaSaptashatiChapter13Total),
  stuti('aditya-hridayam', verseCounts.adityaHridayamTotal),
  stuti('gopala-stotram', verseCounts.gopalaStotramTotal),
];

type LibraryLookup = {
  isActive: (id: string) => boolean;
  nameHi: (id: string) => string;
  nameEn: (id: string) => string;
};

export function flatVerse(
  sourceId: string,
  verseIndex: number,
  verse: FlatVerse | undefined,
  { nameHi, nameEn }: Pick<LibraryLookup, 'nameHi' | 'nameEn'>
): UniformVerse | null {
  if (!verse) return null;
  return {
    sourceId,
    sourceNameHi: nameHi(sourceId),
    sourceNameEn: nameEn(sourceId),
    verseIndex,
    textHi: verse.lines,
    textEn: verse.linesEn,
    meaningHi: verse.meaningHi,
    meaningEn: verse.meaningEn,
    ...regionalMeanings(verse),
    labelHi: verse.labelHi,
    labelEn: verse.labelEn,
  };
}

export function flatPoolSegments({ isActive, nameHi, nameEn }: LibraryLookup): PoolSegment[] {
  const segments: PoolSegment[] = [];
  for (const src of FLAT_SOURCES) {
    if (!isActive(src.id)) continue;
    const getAt = (offset: number) =>
      flatVerse(src.id, offset, src.load()[offset], { nameHi, nameEn });
    segments.push({
      sourceId: src.id,
      length: src.length,
      lastPositions: [{ chapter: 1, verseIndex: src.length - 1 }],
      getAt,
      find: (verseIndex, chapter) => (chapter == null ? getAt(verseIndex) : null),
    });
  }
  return segments;
}

