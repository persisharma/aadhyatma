import { regionalMeanings } from '@/utils/regionalMeanings';
/**
 * On-device search index for the entire Vedansh library (PRD-03).
 *
 * Metro ships an offline snapshot compiled from the same data as the readers.
 * Unpack it lazily. Dev, tests and recovery use the canonical builders below.
 *
 * Adding a new section: see RULEBOOK §7. If the section uses the standard
 * `lines`/`linesEn` or `sanskrit`/`linesEn`/`transliteration` field shape it
 * is picked up automatically once added to `library` in `texts.ts`. A section
 * with a novel verse shape needs a new branch in {@link entryUnits}.
 */

import { snapshot } from './searchSnapshot';
import { createLookup, readVerses, SEARCH_SCHEMA, unpack, type SearchSnapshot } from './searchPostings';
import { library, type LibraryEntry } from './texts';
import { readingLinks } from './readingLinks';
import { getKathaLibrary } from '../panchang/vratCatalog';
import { deities } from './deities';
import { getChalisa, type ChalisaId } from './chalisaRegistry';
import { getAshtakam, ashtakamIds, type AshtakamId } from './ashtakam';
import { getSuktam, suktamIds, type SuktamId } from './suktam';
import { getKavacham, kavachamIds, type KavachamId } from './kavacham';
import { getStuti, stutiIds, type StutiId } from './stuti';
import { saptashatiChapterIds } from './saptashatiCore';
import {
  aartiCollection,
  aartiIdByIndex,
} from './aarti';
import { japamMantras, type JapamMantra } from './japam';
import {
  templesWithDetails,
  type TempleEntry,
  type TheerthGroup,
} from './theerth/temples';
import {
  getGitaChapter,
  gitaChaptersManifest,
} from './gita';
import { getKathaChapter, kathaChapters, KATHA_VACHAN } from './katha-vachan';
import { getGarudPuranChapter, garudPuranChaptersManifest } from './garud-puran';
import { BHAGAVATAM_ID, bhagavatamSelections, bhagavatamTitleHi, bhagavatamTitleEn, bhagavatamVerseTarget, getBhagavatamChapter } from './bhagavatam';
import { getGitaSaarChapter, gitaSaarChaptersManifest, type GitaSaarVerse } from './gita-saar';
import {
  getSundarkandChapter,
  sundarkandChaptersManifest,
  type SundarkandVerse,
} from './sundarkand';
import {
  getShivaStrotamChapter,
  shivaStrotamChaptersManifest,
  type ShivaStrotamVerse,
} from './shiva-strotam';
import {
  getDurgaStotramChapter,
  durgaStotramChaptersManifest,
} from './durga-stotram';
import {
  getSaraswatiStotramChapter,
  saraswatiStotramChaptersManifest,
} from './saraswati-stotram';
import {
  getGaneshStotramChapter,
  ganeshStotramChaptersManifest,
} from './ganesh-stotram';
import {
  getVishnuSahasranamaChapter,
  vishnuSahasranamaChaptersManifest,
} from './vishnu-sahasranama';
import {
  getHanumanAshtakChapter,
  hanumanAshtakChaptersManifest,
} from './hanuman-ashtak';
import {
  getBajrangBaanChapter,
  bajrangBaanChaptersManifest,
  type BajrangBaanVerse,
} from './bajrang-baan';
import {
  getRamStutiChapter,
  ramStutiChaptersManifest,
} from './ram-stuti';
import {
  getKrishnaStotramChapter,
  krishnaStotramChaptersManifest,
} from './krishna-stotram';
import {
  getRamcharitmanasChapter,
  ramcharitmanasChaptersManifest,
} from './ramcharitmanas';
import {
  valmikiRamayanDailySelection,
  type ValmikiRamayanVerse,
} from './valmiki-ramayan';
import { getSanskar, sanskarIds } from './sanskar';
import { getBhajan } from './bhajan';
import { VIDHI_ENTRIES, type VidhiEntry } from './vidhi';
import { getPurposeMeta } from './purposes';
import { purposesForText } from './discoveryMeta';
import type { Lang } from './gita/language';
import { dynamicLabel } from '../utils/dynamicLabel';
import { contentByLang, verseLinesByLang } from '../utils/localize';
import { MatchRank, normalize, rankAny } from './searchNormalize';

const CHALISA_IDS: readonly ChalisaId[] = [
  'hanuman-chalisa',
  'shiv-chalisa',
  'durga-chalisa',
  'ganesh-chalisa',
  'gayatri-chalisa',
  'ram-chalisa',
  'krishna-chalisa',
  'vishnu-chalisa',
  'saraswati-chalisa',
  'khatu-shyam-chalisa',
  'lakshmi-chalisa',
  'surya-chalisa',
  'vaishno-devi-chalisa',
  'shani-chalisa',
  'santoshi-mata-chalisa',
  'kali-chalisa',
  'radha-chalisa',
];

const ASHTAKAM_IDS: readonly AshtakamId[] = ashtakamIds;
const SUKTAM_IDS: readonly SuktamId[] = suktamIds;
const KAVACHAM_IDS: readonly KavachamId[] = kavachamIds;
const STUTI_IDS: readonly StutiId[] = stutiIds;

/** Cap how many verses can come back from a single query (UX + perf). */
export const VERSE_RESULT_CAP = 50;

export type SearchSectionEntry = {
  type: 'section';
  id: string;
  /** The library `sourceId` — used by `entryRoutes.ts` to navigate. */
  sourceId: string;
  displayHi: string;
  displayEn: string;
  displayGu?: string;
  displayKn?: string;
  /** Optional small subtitle e.g. "40 चौपाई · अर्थ सहित". */
  subtitleHi: string;
  /** Tools can supply their own secondary line in subtitleHi. */
  subtitleEn?: string;
  stepCount?: number;
  /** Single-glyph Devanagari thumbnail. */
  thumb: string;
  /** Normalized blob of every searchable field for this section. */
  norm: string;
  /** Per-field normalized values, used by ranking. */
  fieldsNorm: readonly string[];
};

export type SearchDeityEntry = {
  type: 'deity';
  id: string;
  deityId: string;
  displayHi: string;
  displayEn: string;
  norm: string;
  fieldsNorm: readonly string[];
};

export type SearchVerseEntry = {
  templeId?: string;
  type: 'verse';
  id: string;
  sourceId: string;
  chapter?: number;
  verseIndex: number;
  /** A short label like "श्लोक 2.47" / "चौपाई 9". Used in the result row. */
  labelHi: string;
  labelEn: string;
  /** The first line of the verse text — the snippet shown in the result row. */
  firstLineHi: string;
  firstLineEn: string;
  /** Section title for the result row's secondary text. */
  sectionNameHi: string;
  sectionNameEn: string;
  norm: string;
  fieldsNorm: readonly string[];
};

export type SearchEntry =
  | SearchSectionEntry
  | SearchDeityEntry
  | SearchVerseEntry;

export type SearchIndex = {
  sections: readonly SearchSectionEntry[];
  deities: readonly SearchDeityEntry[];
  verses: readonly SearchVerseEntry[];
  partial?: boolean;
  lookup?: ReturnType<typeof createLookup>;
};

export type SearchHit<E extends SearchEntry = SearchEntry> = {
  entry: E;
  rank: MatchRank;
};

export type SearchResults = {
  query: string;
  sections: SearchHit<SearchSectionEntry>[];
  deities: SearchHit<SearchDeityEntry>[];
  verses: SearchHit<SearchVerseEntry>[];
  /** True if the verse list was capped (i.e. more potential hits exist). */
  versesCapped: boolean;
};

let cached: SearchIndex | null = null;
let directory: SearchIndex | null = null;
let active = snapshot?.schema === SEARCH_SCHEMA ? snapshot : null;

/** Small title directory on the first render. Verse data is deliberately
 * absent until an asynchronous slice is ready. Never expose a mutable array. */
export function searchProgress(): SearchIndex {
  if (cached) return cached;
  if (!directory) {
    if (active) {
      try {
        const titles = unpack<Pick<SearchIndex, 'sections' | 'deities'>>(active.directory());
        directory = { ...titles, partial: true, verses: [], lookup: createLookup(active) };
      } catch {
        active = null;
      }
    }
    directory ??= { sections: buildSectionEntries(), deities: buildDeityEntries(), partial: true, verses: [] };
  }
  return pending?.verses.length ? { ...directory, verses: pending.verses.slice() } : directory;
}

/**
 * The index is built by ONE resumable job, shared by every caller.
 *
 * The background warm-up advances it a few milliseconds at a time; a caller
 * that needs the index right now (`getSearchIndex`) simply runs the same job to
 * the end. Nothing is ever built twice and no progress is ever thrown away —
 * a tap that beats the warm-up finishes what the warm-up already started.
 */
type PendingBuild = { verses: SearchVerseEntry[]; units: Generator<void, void, void> };
let pending: PendingBuild | null = null;

type VerseSink = { push(input: VerseSource): void };

// Share the chunked readers and the Aarti and Chalisa collections already
// imported above. Keep Gita commentaries and other cold payloads out of warm-up.
function sharedBuilder(id: string) {
  if (CHALISA_IDS.includes(id as ChalisaId) || aartiIdByIndex.some(aarti => aarti === id)) {
    return pushSharedHymn;
  }
  if (id === 'ramcharitmanas') return pushChapteredRamcharitmanas;
  if (id === 'sundarkand') return pushChapteredSundarkand;
  if (id === 'durga-saptashati-core') return pushChapteredSaptashati;
  return undefined;
}

export function* sharedSearchSources(): Generator<VerseSource> {
  const batch: VerseSource[] = [];
  for (const entry of indexableEntries()) {
    const build = sharedBuilder(entry.id);
    if (!build) continue;
    for (const _ of build(batch, entry)) {
      yield* batch;
      batch.length = 0;
    }
    yield* batch;
    batch.length = 0;
  }
}

function* verseUnits(verses: SearchVerseEntry[]): Generator<void, void, void> {
  if (active) {
    for (const row of readVerses(active, sharedSearchSources(), versePreview, verseFields)) {
      verses.push(row);
      yield;
    }
    return;
  }
  for (const entry of indexableEntries()) {
    yield* entryUnits(verses, entry);
    yield;
  }
}

/**
 * Run build units until `budgetMs` has been spent or the index is complete.
 * Returns true once the index exists.
 */
function advance(budgetMs: number): boolean {
  if (cached) return true;
  if (!pending) {
    searchProgress();
    const verses: SearchVerseEntry[] = [];
    pending = { verses, units: verseUnits(verses) };
  }
  const started = Date.now();
  try {
    for (;;) {
      if (pending.units.next().done) {
        const { sections, deities, lookup } = directory!;
        cached = { sections, deities, verses: pending.verses, lookup };
        pending = null;
        return true;
      }
      if (Date.now() - started >= budgetMs) return false;
    }
  } catch (error) {
    // A generator that has thrown reports `done` on every later call. Without
    // this reset the next caller would "finish" it and cache a half-built index
    // with no error at all. Starting over means a broken corpus fails loudly
    // every time, exactly as the old single-pass build did.
    pending = null;
    // A broken snapshot cannot safely supply postings for a different set
    // of rows. Start clean from the canonical readers on the next slice.
    if (active) {
      active = null;
      directory = null;
      return advance(budgetMs);
    }
    throw error;
  }
}

/**
 * The index, now — building synchronously whatever is left. Prefer
 * `peekSearchIndex` + `warmSearchIndex` on any path the user is waiting on.
 */
export function getSearchIndex(): SearchIndex {
  advance(Infinity);
  return cached!;
}

/** Searched while the real index is still being built: yields no hits, costs nothing. */
export const EMPTY_SEARCH_INDEX: SearchIndex = { sections: [], deities: [], verses: [] };

/** The index if it is already built, else null. Never does any work. */
export function peekSearchIndex(): SearchIndex | null {
  return cached;
}

/** Default slice: half a frame, so a slice can never cost the one after it. */
export const SEARCH_SLICE_BUDGET_MS = 8;

/**
 * Build the index in the background: `budgetMs` of work, then hand the thread
 * back through `yieldToUI`, repeat.
 *
 * WHY. The build is ~0.7 s of CPU on a desktop — seconds on a phone — and it
 * runs while the user is looking at Home, so it must never hold the thread for
 * a frame. A time budget with small units underneath (one chapter, one temple)
 * keeps every slice short no matter which source it lands in.
 *
 * Safe to call more than once, even concurrently — the background walk and the
 * Search screen both do. Every caller advances the SAME job, so concurrent
 * callers simply share the work between them and all resolve to one index.
 */
export async function warmSearchIndex(
  yieldToUI: () => Promise<void> = () => Promise.resolve(),
  budgetMs: number = SEARCH_SLICE_BUDGET_MS,
  progress?: (partial: SearchIndex) => void,
): Promise<SearchIndex> {
  let last = -Infinity;
  while (!cached) {
    await yieldToUI();
    if (!advance(budgetMs) && progress && Date.now() - last >= 80) {
      last = Date.now();
      progress(searchProgress());
    }
  }
  return cached;
}

/**
 * Reset the cache. Exposed for tests; production code should not call this.
 * Index construction is deterministic from bundled data, so there is no
 * correctness reason to invalidate at runtime.
 */
export function _resetSearchIndexForTest(source: SearchSnapshot | null = snapshot): void {
  active = source?.schema === SEARCH_SCHEMA ? source : null;
  directory = null;
  cached = null;
  pending = null;
}

const regionalLanguages = ['gu', 'kn', 'mr', 'te'] as const;

/** Search against the same spelling and detail line that the result will display. */
export function searchSectionText(lang: Lang, entry: SearchSectionEntry) {
  const nativeTitle = entry.sourceId.startsWith('tool:') && lang !== 'en' ? entry.displayHi
    : lang === 'gu' ? entry.displayGu : lang === 'kn' ? entry.displayKn : undefined;
  const title = nativeTitle ?? contentByLang(lang, entry.displayHi, entry.displayEn);
  const detail = entry.subtitleEn ? contentByLang(lang, entry.subtitleHi, entry.subtitleEn) : entry.subtitleHi;
  const n = entry.stepCount;
  const subtitle = n == null ? detail : detail + ' · ' +
    dynamicLabel(lang, `${n} चरण`, n === 1 ? '1 step' : `${n} steps`, 'stepCount', n);
  return { title, subtitle };
}

function buildSectionEntries(): readonly SearchSectionEntry[] {
  // Vidhi rows ride the section group (PRD-19 Phase 2B): a vidhi is a
  // procedure, not a text, so it contributes a single openable row (no verse
  // entries). SearchScreen routes vidhi sourceIds to VidhiDetail.
  const sections: SearchSectionEntry[] = [
    ...library.filter(entry => !entry.hidden).map(sectionEntry), ...VIDHI_ENTRIES.map(vidhiSectionEntry),
    ...getKathaLibrary().map((katha): SearchSectionEntry => {
      const fields = [katha.titleHi, katha.titleEn, 'कथा', 'Katha story'];
      if (katha.titleGu) fields.push(katha.titleGu);
      if (katha.titleKn) fields.push(katha.titleKn);
      if (katha.titleAliases) fields.push(...katha.titleAliases);
      const fieldsNorm = fields.map(normalize);
      return { type: 'section', id: `section:katha:${katha.id}`, sourceId: `katha:${katha.id}`,
        displayHi: katha.titleHi, displayEn: katha.titleEn, displayGu: katha.titleGu, displayKn: katha.titleKn,
        subtitleHi: 'कथा संग्रह', subtitleEn: 'Katha Library',
        thumb: 'क', norm: fieldsNorm.join(' '), fieldsNorm };
    }),
    ...readingLinks.map((link): SearchSectionEntry => {
      const fieldsNorm = [link.titleHi, link.titleEn, link.detailHi, link.detailEn].map(normalize);
      return { type: 'section', id: `section:${link.id}`, sourceId: link.id,
        displayHi: link.titleHi, displayEn: link.titleEn, subtitleHi: link.detailHi, subtitleEn: link.detailEn,
        thumb: '॥', norm: fieldsNorm.join(' '), fieldsNorm };
    }),
    { type: 'section', id: 'section:katha-library', sourceId: 'katha-library',
      displayHi: 'कथा संग्रह', displayEn: 'Katha Library', subtitleHi: 'व्रत और पर्व की कथाएँ',
      subtitleEn: 'Stories for fasts and festivals', thumb: '॥',
      norm: normalize('कथा संग्रह व्रत Katha Library vrat stories'),
      fieldsNorm: [normalize('कथा संग्रह व्रत'), normalize('Katha Library vrat stories')] },
  ];
  // Compile only directory fields here. No reader bodies are needed before the
  // first result, and the release snapshot stores the same normalized fields.
  return sections.map(entry => {
    const fields = new Set(entry.fieldsNorm);
    for (const lang of ['hi', 'en', ...regionalLanguages] as const) {
      const { title, subtitle } = searchSectionText(lang, entry);
      fields.add(normalize(title));
      fields.add(normalize(subtitle));
    }
    const fieldsNorm = [...fields];
    return { ...entry, fieldsNorm, norm: fieldsNorm.join(' ') };
  });
}

function vidhiSectionEntry(vidhi: VidhiEntry): SearchSectionEntry {
  const personal = vidhi.anchor === 'personal-tithi';
  const subtitleHi = `${personal ? 'स्मरण विधि' : 'पूजा विधि'} · ${vidhi.steps.length} चरण`;
  const fields = [
    vidhi.titleHi,
    vidhi.titleEn,
    subtitleHi,
    personal ? 'तर्पण विधि पितृ स्मरण श्राद्ध मार्गदर्शिका' : 'पूजा विधि',
    personal ? 'Tarpana Shraddha Pitru remembrance guide' : 'Puja Vidhi',
    'vidhi',
  ];
  const fieldsNorm = fields.map(normalize);
  return {
    type: 'section',
    id: `section:${vidhi.id}`,
    sourceId: vidhi.id,
    displayHi: vidhi.titleHi,
    displayEn: vidhi.titleEn,
    subtitleHi: personal ? 'स्मरण विधि' : 'पूजा विधि',
    subtitleEn: personal ? 'Remembrance ritual' : 'Puja Vidhi',
    stepCount: vidhi.steps.length,
    thumb: '॥',
    norm: fieldsNorm.join(' '),
    fieldsNorm,
  };
}

function sectionEntry(entry: LibraryEntry): SearchSectionEntry {
  const purposeFields = purposesForText(entry.id).flatMap((purposeId) => {
    const purpose = getPurposeMeta(purposeId);
    return [purpose.nameHi, purpose.nameEn, purpose.id];
  });
  const fields = [
    entry.nameHi,
    entry.nameEn,
    entry.sub,
    entry.thumb,
    ...(entry.searchAliases ?? []),
    ...purposeFields,
  ];
  const fieldsNorm = fields.map(normalize);
  return {
    type: 'section',
    id: `section:${entry.id}`,
    sourceId: entry.id,
    displayHi: entry.nameHi,
    displayEn: entry.nameEn,
    subtitleHi: entry.sub,
    subtitleEn: entry.subEn,
    thumb: entry.thumb,
    norm: fieldsNorm.join(' '),
    fieldsNorm,
  };
}

function buildDeityEntries(): readonly SearchDeityEntry[] {
  return deities.map((d) => {
    const fields = [d.nameHi, d.nameEn, d.id, ...regionalLanguages.map(lang => contentByLang(lang, d.nameHi, d.nameEn))];
    const fieldsNorm = fields.map(normalize);
    return {
      type: 'deity',
      id: `deity:${d.id}`,
      deityId: d.id,
      displayHi: d.nameHi,
      displayEn: d.nameEn,
      norm: fieldsNorm.join(' '),
      fieldsNorm,
    };
  });
}

/**
 * Index ONE library entry, as a sequence of small units of work. Each `yield`
 * is a point where the build may pause and hand the thread back. The heavy
 * sources yield inside themselves — per Gita verse, per chapter (Sundarkand and
 * the stotram corpora) or per temple (Theerth) — because an entry-sized unit
 * was far too coarse: the Gītā alone measured ~225 ms, over a dozen frames.
 */
function* entryUnits(verses: SearchVerseEntry[], entry: LibraryEntry): Generator<void, void, void> {
  const shared = sharedBuilder(entry.id);
  if (shared) {
    yield* shared({ push: input => verses.push(makeVerseEntry(input)) }, entry);
    return;
  }

  if (ASHTAKAM_IDS.includes(entry.id as AshtakamId)) {
    pushAshtakamVerses(verses, entry);
    return;
  }

  if (SUKTAM_IDS.includes(entry.id as SuktamId)) {
    pushSuktamVerses(verses, entry);
    return;
  }

  if (KAVACHAM_IDS.includes(entry.id as KavachamId)) {
    pushKavachamVerses(verses, entry);
    return;
  }

  if (STUTI_IDS.includes(entry.id as StutiId)) {
    pushStutiVerses(verses, entry);
    return;
  }

  if (entry.id === 'bhagavad-gita' || entry.id === BHAGAVATAM_ID) {
    const isBhagavatam = entry.id === BHAGAVATAM_ID;
    yield* pushChapteredGita(
      verses, entry,
      isBhagavatam ? bhagavatamSelections : gitaChaptersManifest,
      isBhagavatam ? getBhagavatamChapter : getGitaChapter,
    );
    return;
  }

  if (entry.id === KATHA_VACHAN) {
    for (const group of kathaChapters) {
      for (const [verseIndex, story] of getKathaChapter(group.chapter).stories.entries()) {
        verses.push(makeVerseEntry({
          sourceId: entry.id, chapter: group.chapter, verseIndex,
          sectionNameHi: group.titleHi, sectionNameEn: group.titleEn,
          labelHi: `कथा ${group.firstStory + verseIndex}`, labelEn: `Katha ${group.firstStory + verseIndex}`,
          linesHi: [story.titleHi, ...story.bodyHi], linesEn: [],
          meaningHi: story.reference, meaningEn: '',
          regional: [
            ...(['gu', 'kn', 'mr', 'te'] as const).map(lang => contentByLang(lang, story.titleHi, story.titleHi)),
            ...story.bodyGu, ...story.bodyKn, ...story.bodyMr, ...story.bodyTe, ...Object.values(story.references),
          ],
        }));
        yield;
      }
    }
    return;
  }

  if (entry.id === 'garud-puran') {
    yield* pushChapteredGarudPuran(verses, entry);
    return;
  }

  if (entry.id === 'gita-saar') {
    yield* pushChapteredGitaSaar(verses, entry);
    return;
  }

  if (entry.id === 'shiva-strotam') {
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      shivaStrotamChaptersManifest,
      getShivaStrotamChapter
    );
    return;
  }

  if (entry.id === 'durga-stotram') {
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      durgaStotramChaptersManifest,
      getDurgaStotramChapter
    );
    return;
  }

  if (entry.id === 'saraswati-stotram') {
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      saraswatiStotramChaptersManifest,
      getSaraswatiStotramChapter
    );
    return;
  }

  if (entry.id === 'ganesh-stotram') {
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      ganeshStotramChaptersManifest,
      getGaneshStotramChapter
    );
    return;
  }

  if (entry.id === 'vishnu-sahasranama') {
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      vishnuSahasranamaChaptersManifest,
      getVishnuSahasranamaChapter
    );
    return;
  }

  if (entry.id === 'hanuman-ashtak') {
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      hanumanAshtakChaptersManifest,
      getHanumanAshtakChapter
    );
    return;
  }

  if (entry.id === 'bajrang-baan') {
    yield* pushChapteredBajrangBaan(verses, entry);
    return;
  }

  if (entry.id === 'ram-stuti' || entry.id === 'ram-aarti') {
    // 'ram-aarti' is the Aarti-list alias for the Ram Stuti content, so it
    // indexes the same verses under its own sourceId (see texts.ts / entryRoutes.ts).
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      ramStutiChaptersManifest,
      getRamStutiChapter
    );
    return;
  }

  if (entry.id === 'krishna-stotram') {
    yield* pushChapteredShivaStrotamShape(
      verses,
      entry,
      krishnaStotramChaptersManifest,
      getKrishnaStotramChapter
    );
    return;
  }

  if (entry.id === 'valmiki-ramayan') {
    pushChapteredValmikiRamayan(verses, entry);
    return;
  }

  if (entry.category === 'bhajan') {
    pushBhajan(verses, entry);
    return;
  }

  if (entry.category === 'sanskar') {
    pushSanskar(verses, entry);
    return;
  }

  if (entry.category === 'japam') {
    pushJapam(verses, entry);
    return;
  }

  if (entry.category === 'theerth') {
    yield* pushTheerth(verses, entry);
    return;
  }

  // Unknown section shape — silently skip rather than crash. Caught by the
  // section-coverage test in __tests__/searchIndex.test.ts.
}

/** Entries that contribute verses: active and not hidden. */
function indexableEntries(): readonly LibraryEntry[] {
  return library.filter((entry) => !entry.hidden && entry.status === 'active');
}


function* pushSharedHymn(out: VerseSink, entry: LibraryEntry) {
  const aarti = aartiIdByIndex.findIndex(id => id === entry.id);
  const verses = aarti < 0 ? getChalisa(entry.id).verses : aartiCollection[aarti].verses;
  for (const [verseIndex, v] of verses.entries()) {
    out.push({
      sourceId: entry.id,
      sectionNameHi: entry.nameHi,
      sectionNameEn: entry.nameEn,
      verseIndex,
      labelHi: v.labelHi,
      labelEn: v.labelEn,
      linesHi: v.lines,
      linesEn: v.linesEn,
      meaningHi: v.meaningHi,
      meaningEn: v.meaningEn,
      regional: Object.values(regionalMeanings(v)),
    });
    yield;
  }
}

function pushAshtakamVerses(out: SearchVerseEntry[], entry: LibraryEntry) {
  const ashtakam = getAshtakam(entry.id);
  ashtakam.verses.forEach((v, idx) => {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        verseIndex: idx,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      })
    );
  });
}

function pushStutiVerses(out: SearchVerseEntry[], entry: LibraryEntry) {
  const stuti = getStuti(entry.id);
  stuti.verses.forEach((v, idx) => {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        verseIndex: idx,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      })
    );
  });
}

function pushKavachamVerses(out: SearchVerseEntry[], entry: LibraryEntry) {
  const kavacham = getKavacham(entry.id);
  kavacham.verses.forEach((v, idx) => {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        verseIndex: idx,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      })
    );
  });
}

function pushSuktamVerses(out: SearchVerseEntry[], entry: LibraryEntry) {
  const suktam = getSuktam(entry.id);
  suktam.verses.forEach((v, idx) => {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        verseIndex: idx,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      })
    );
  });
}

function* pushChapteredGita(
  out: SearchVerseEntry[],
  entry: LibraryEntry,
  manifest: typeof gitaChaptersManifest,
  getChapter: typeof getGitaChapter,
) {
  for (const ch of manifest) {
    const chapter = getChapter(ch.chapter);
    for (const [idx, v] of chapter.verses.entries()) {
      const reference = v.scriptureRef ?? `${ch.chapter}.${v.number}`;
      out.push(
        makeVerseEntry({
          sourceId: entry.id,
          sectionNameHi: entry.nameHi,
          sectionNameEn: entry.nameEn,
          chapter: ch.chapter,
          verseIndex: idx,
          labelHi: `श्लोक ${reference}`,
          labelEn: `Verse ${reference}`,
          linesHi: v.sanskrit,
          linesEn: v.transliteration,
          readerLines: entry.id === 'bhagavad-gita'
            ? () => (['en', 'gu', 'kn'] as const).flatMap(lang =>
                verseLinesByLang(lang, v.sanskrit, v.transliteration, reference))
            : undefined,
          meaningHi: v.meaningHi,
          meaningEn: v.meaningEn,
          regional: Object.values(regionalMeanings(v)),
        })
      );
      // Regional rendering and folding run inside the existing lazy build.
      // Let the scheduler check its time budget between Gita verses.
      if (entry.id === 'bhagavad-gita') yield;
    }
    yield;
  }
}

// दुर्गा सप्तशती is one granth card (hidden chapters), so its verses are indexed
// under the granth sourceId with chapter 1..13 — like the Gita — and a verse hit
// routes to that chapter's StutiReader (see entryRoutes.buildProgressTarget).
function* pushChapteredSaptashati(out: VerseSink, entry: LibraryEntry) {
  for (const [i, chapterId] of saptashatiChapterIds.entries()) {
    const ch = i + 1;
    getStuti(chapterId).verses.forEach((v, idx) => {
      out.push({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        chapter: ch,
        verseIndex: idx,
        labelHi: `अध्याय ${ch} · ${v.labelHi}`,
        labelEn: `Chapter ${ch} · ${v.labelEn}`,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      });
    });
    // One chapter per unit: a whole corpus in one go is a dropped frame.
    yield;
  }
}

function* pushChapteredGarudPuran(out: SearchVerseEntry[], entry: LibraryEntry) {
  for (const ch of garudPuranChaptersManifest) {
    getGarudPuranChapter(ch.chapter).verses.forEach((page, idx) => out.push(makeVerseEntry({
      sourceId: entry.id,
      sectionNameHi: `${entry.nameHi} · ${ch.titleHi}`,
      sectionNameEn: `${entry.nameEn} · ${ch.titleEn}`,
      chapter: ch.chapter, verseIndex: idx,
      labelHi: `पाठ ${ch.chapter} · पृष्ठ ${idx + 1}`,
      labelEn: `Reading ${ch.chapter} · Page ${idx + 1}`,
      linesHi: [page.titleHi], linesEn: [page.titleEn],
      meaningHi: page.meaningHi, meaningEn: page.meaningEn,
      regional: Object.values(regionalMeanings(page)),
    })));
    yield;
  }
}

// गीता सार: the corpus Sanskrit/IAST (so a Gita query also surfaces the
// theme page) plus the theme's own saar as the meaning fields. One theme per
// unit — yields like the other chaptered corpora so the slice build never
// pushes the whole compilation in one frame.
function* pushChapteredGitaSaar(out: SearchVerseEntry[], entry: LibraryEntry) {
  for (const ch of gitaSaarChaptersManifest) {
    const chapter = getGitaSaarChapter(ch.chapter);
    chapter.verses.forEach((v: GitaSaarVerse, idx) => {
      out.push(
        makeVerseEntry({
          sourceId: entry.id,
          sectionNameHi: `${entry.nameHi} · ${ch.titleHi}`,
          sectionNameEn: `${entry.nameEn} · ${ch.titleEn}`,
          chapter: ch.chapter,
          verseIndex: idx,
          labelHi: `श्लोक ${v.gitaChapter}.${v.gitaVerse}`,
          labelEn: `Verse ${v.gitaChapter}.${v.gitaVerse}`,
          linesHi: v.sanskrit,
          linesEn: v.transliteration,
          meaningHi: `${v.themeHi} — ${v.meaningHi}`,
          meaningEn: `${v.themeEn} — ${v.meaningEn}`,
          regional: Object.values(regionalMeanings(v)),
        })
      );
    });
    yield;
  }
}

function* pushChapteredSundarkand(out: VerseSink, entry: LibraryEntry) {
  for (const ch of sundarkandChaptersManifest) {
    const chapter = getSundarkandChapter(ch.chapter);
    chapter.verses.forEach((v: SundarkandVerse, idx) => {
      out.push({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        chapter: ch.chapter,
        verseIndex: idx,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      });
    });
    // One chapter per unit: a whole corpus in one go is a dropped frame.
    yield;
  }
}

type ChapterSummaryLike = { chapter: number };
type ChapteredShivaStrotamLike = {
  verses: readonly ShivaStrotamVerse[];
};

function* pushChapteredShivaStrotamShape(
  out: SearchVerseEntry[],
  entry: LibraryEntry,
  manifest: readonly ChapterSummaryLike[],
  getChapter: (chapter: number) => ChapteredShivaStrotamLike
) {
  for (const ch of manifest) {
    const chapter = getChapter(ch.chapter);
    chapter.verses.forEach((v, idx) => {
      out.push(
        makeVerseEntry({
          sourceId: entry.id,
          sectionNameHi: entry.nameHi,
          sectionNameEn: entry.nameEn,
          chapter: ch.chapter,
          verseIndex: idx,
          labelHi: `श्लोक ${ch.chapter}.${v.number}`,
          labelEn: `Verse ${ch.chapter}.${v.number}`,
          linesHi: v.sanskrit,
          linesEn: v.linesEn,
          meaningHi: v.meaningHi,
          meaningEn: v.meaningEn,
          regional: Object.values(regionalMeanings(v)),
        })
      );
    });
    // One chapter per unit: a whole corpus in one go is a dropped frame.
    yield;
  }
}

function* pushChapteredBajrangBaan(out: SearchVerseEntry[], entry: LibraryEntry) {
  for (const ch of bajrangBaanChaptersManifest) {
    const chapter = getBajrangBaanChapter(ch.chapter);
    chapter.verses.forEach((v: BajrangBaanVerse, idx) => {
      out.push(
        makeVerseEntry({
          sourceId: entry.id,
          sectionNameHi: entry.nameHi,
          sectionNameEn: entry.nameEn,
          chapter: ch.chapter,
          verseIndex: idx,
          labelHi: v.labelHi,
          labelEn: v.labelEn,
          linesHi: v.lines,
          linesEn: v.linesEn,
          meaningHi: v.meaningHi,
          meaningEn: v.meaningEn,
          regional: Object.values(regionalMeanings(v)),
        })
      );
    });
    // One chapter per unit: a whole corpus in one go is a dropped frame.
    yield;
  }
}

function* pushChapteredRamcharitmanas(
  out: VerseSink,
  entry: LibraryEntry
) {
  for (const ch of ramcharitmanasChaptersManifest) {
    const chapter = getRamcharitmanasChapter(ch.chapter);
    // Doha numbers restart within each Kand. Display that context while
    // routing to the actual part and zero-based page, including late parts.
    const kandHi = ch.titleHi.split(' · ')[0];
    const kandEn = ch.titleEn.split(' · ')[0];
    for (const [idx, v] of chapter.verses.entries()) {
      out.push({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        chapter: ch.chapter,
        verseIndex: idx,
        labelHi: `${kandHi} · ${v.labelHi}`,
        labelEn: `${kandEn} · ${v.labelEn}`,
        linesHi: v.lines,
        linesEn: v.linesEn,
        readerLines: () => (['en', 'gu', 'kn', 'te'] as const).flatMap(lang =>
          verseLinesByLang(lang, v.lines, v.linesEn, v.labelHi)),
        meaningHi: v.meaningHi,
        // The reader falls back to Hindi. Index that explanation only once.
        meaningEn: v.meaningEn === v.meaningHi ? '' : v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      });
      yield;
    }
  }
}

function pushChapteredValmikiRamayan(out: SearchVerseEntry[], entry: LibraryEntry) {
  // Index the established anchor selection, not all 23k verses. The global
  // index duplicates normalized text in memory; indexing the complete epic
  // would make opening Search load every kāṇḍa and materially regress startup.
  valmikiRamayanDailySelection.forEach((v: ValmikiRamayanVerse) => {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        chapter: v.kanda,
        verseIndex: v.numInSection - 1,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      })
    );
  });
}

/** Bhajans share the aarti verse shape (`lines` + `linesEn`) — RULEBOOK §7 Path A. */
function pushBhajan(out: SearchVerseEntry[], entry: LibraryEntry) {
  const bhajan = getBhajan(entry.id);
  if (!bhajan) return;
  bhajan.verses.forEach((v, verseIdx) => {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        verseIndex: verseIdx,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      })
    );
  });
}

const THEERTH_ENTRY_TO_GROUP: Record<string, TheerthGroup | 'all'> = {
  'dvadasha-jyotirlinga': 'jyotirlinga',
  'char-dham': 'char-dham',
  'chota-char-dham': 'chota-char-dham',
  'shakti-peeth': 'shakti-peeth',
  'famous-theerth': 'all',
};

function* pushTheerth(out: SearchVerseEntry[], entry: LibraryEntry) {
  const filter = THEERTH_ENTRY_TO_GROUP[entry.id];
  if (!filter) return;
  // Search is built on demand, so this is a legitimate place to pay for the
  // readings; the browse screens must keep using the row-only `temples`.
  const withDetails = templesWithDetails();
  const list: readonly TempleEntry[] =
    filter === 'all' ? withDetails : withDetails.filter((t) => t.groups.includes(filter));
  // Loading the readings is its own unit; after that, one temple per unit —
  // normalising a full bilingual §12.6 reading is ~1.5 ms a temple, and the
  // full list is 71 of them.
  yield;
  for (const [idx, t] of list.entries()) {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        verseIndex: idx,
        templeId: t.id,
        labelHi: t.nameHi,
        labelEn: t.nameEn,
        linesHi: [t.nameHi, `${t.cityHi}, ${t.stateHi}`],
        linesEn: [t.nameEn, `${t.cityEn}, ${t.stateEn}`],
        meaningHi: [t.significanceHi, t.originStoryHi, ...(t.sections ?? []).map((s) => s.bodyHi)].join('\n'),
        meaningEn: [t.significanceEn, t.originStoryEn, ...(t.sections ?? []).map((s) => s.bodyEn)].join('\n'),
      })
    );
    yield;
  }
}

function pushSanskar(out: SearchVerseEntry[], entry: LibraryEntry) {
  if (!(sanskarIds as readonly string[]).includes(entry.id)) return;
  const sanskar = getSanskar(entry.id);
  sanskar.verses.forEach((v, verseIdx) => {
    out.push(
      makeVerseEntry({
        sourceId: entry.id,
        sectionNameHi: entry.nameHi,
        sectionNameEn: entry.nameEn,
        verseIndex: verseIdx,
        labelHi: v.labelHi,
        labelEn: v.labelEn,
        linesHi: v.lines,
        linesEn: v.linesEn,
        meaningHi: v.meaningHi,
        meaningEn: v.meaningEn,
        regional: Object.values(regionalMeanings(v)),
      })
    );
  });
}

function pushJapam(out: SearchVerseEntry[], entry: LibraryEntry) {
  const mantra: JapamMantra | undefined = japamMantras.find(
    (m) => m.id === entry.id
  );
  if (!mantra) return;
  out.push(
    makeVerseEntry({
      sourceId: entry.id,
      sectionNameHi: entry.nameHi,
      sectionNameEn: entry.nameEn,
      verseIndex: 0,
      labelHi: 'मंत्र',
      labelEn: 'Mantra',
      linesHi: mantra.lines,
      linesEn: mantra.linesEn,
      meaningHi: mantra.meaningHi,
      meaningEn: mantra.meaningEn,
      regional: Object.values(regionalMeanings(mantra)),
    })
  );
}

export type VerseSource = {
  templeId?: string;
  sourceId: string;
  sectionNameHi: string;
  sectionNameEn: string;
  chapter?: number;
  verseIndex: number;
  labelHi: string;
  labelEn: string;
  linesHi: readonly string[];
  linesEn: readonly string[];
  readerLines?: () => readonly string[];
  meaningHi: string;
  meaningEn: string;
  regional?: readonly string[];
};

export function verseFields(p: VerseSource) {
  return [
    p.sectionNameHi,
    p.sectionNameEn,
    p.labelHi,
    p.labelEn,
    ...p.linesHi,
    ...p.linesEn,
    p.meaningHi,
    p.meaningEn,
    ...(p.regional ?? []),
  ];
}

export function versePreview(p: VerseSource): Omit<SearchVerseEntry, 'fieldsNorm' | 'norm'> {
  const id = `verse:${p.sourceId}:${p.chapter ?? '_'}:${p.verseIndex}`;
  return {
    type: 'verse',
    id,
    sourceId: p.sourceId,
    ...(p.templeId && { templeId: p.templeId }),
    chapter: p.chapter,
    verseIndex: p.verseIndex,
    labelHi: p.labelHi,
    labelEn: p.labelEn,
    firstLineHi: p.linesHi[0] ?? '',
    firstLineEn: p.linesEn[0] ?? '',
    sectionNameHi: p.sectionNameHi,
    sectionNameEn: p.sectionNameEn,
  };
}

function makeVerseEntry(p: VerseSource): SearchVerseEntry {
  const fieldsNorm = verseFields(p).map(normalize);
  for (const line of p.readerLines?.() ?? []) {
    const alias = normalize(line);
    // Preserve the rank of text already discoverable in its authored spelling.
    if (alias && !fieldsNorm.some(field => field.includes(alias))) fieldsNorm.push(alias);
  }
  return {
    ...versePreview(p),
    norm: fieldsNorm.join(' '),
    fieldsNorm,
  };
}

/**
 * Run a search against the lazily-built index.
 *
 * Returns hits grouped by type. Verse hits are capped at {@link VERSE_RESULT_CAP}
 * so a long-tail query doesn't render thousands of rows.
 *
 * Pure function — does not touch storage, does not log queries.
 */
export function runSearch(rawQuery: string, index = getSearchIndex()): SearchResults {
  const q = normalize(rawQuery);
  if (!q) {
    return {
      query: '',
      sections: [],
      deities: [],
      verses: [],
      versesCapped: false,
    };
  }

  const sections = scoreList(index.sections, q);
  const deities = scoreList(index.deities, q);
  let versesAll: SearchHit<SearchVerseEntry>[];
  try {
    versesAll = index.lookup
      ? index.lookup(index.verses, q, VERSE_RESULT_CAP + 1)
      : scoreList(index.verses, q);
  } catch (error) {
    if (!index.lookup) throw error;
    // Damaged postings must never prevent access to available reader text.
    versesAll = scoreList(index.verses, q);
  }
  // Exact references need only one chapter; the background index keeps the curated readings.
  const canonicalQuery = rawQuery.trim().replace(/[०-९૦-૯౦-౯೦-೯]/g, digit => {
    const localizedDigits = '०१२३४५६७८९૦૧૨૩૪૫૬૭૮૯౦౧౨౩౪౫౬౭౮౯೦೧೨೩೪೫೬೭೮೯';
    return String(localizedDigits.indexOf(digit) % 10);
  });
  const target = bhagavatamVerseTarget(canonicalQuery);
  if (target && target.chapter > bhagavatamSelections.length) {
    const verse = getBhagavatamChapter(target.chapter).verses[target.initialIndex];
    const entry = makeVerseEntry({
      sourceId: BHAGAVATAM_ID,
      sectionNameHi: bhagavatamTitleHi,
      sectionNameEn: bhagavatamTitleEn,
      chapter: target.chapter,
      verseIndex: target.initialIndex,
      labelHi: `श्लोक ${canonicalQuery}`,
      labelEn: `Verse ${canonicalQuery}`,
      linesHi: verse.sanskrit,
      linesEn: verse.transliteration,
      meaningHi: verse.meaningHi,
      meaningEn: verse.meaningEn,
      regional: Object.values(regionalMeanings(verse)),
    });
    versesAll.unshift({ entry, rank: MatchRank.EXACT });
  }
  const versesCapped = versesAll.length > VERSE_RESULT_CAP;
  const verses = versesAll.slice(0, VERSE_RESULT_CAP);

  return {
    query: rawQuery,
    sections,
    deities,
    verses,
    versesCapped,
  };
}

function scoreList<E extends SearchEntry>(
  entries: readonly E[],
  q: string
): SearchHit<E>[] {
  const out: SearchHit<E>[] = [];
  for (const entry of entries) {
    const r = rankAny(entry.fieldsNorm, q);
    if (r !== MatchRank.NONE) {
      out.push({ entry, rank: r });
    }
  }
  out.sort((a, b) => a.rank - b.rank);
  return out;
}
