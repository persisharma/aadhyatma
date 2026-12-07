import { getVersePool } from '@/data/versePool';
import { devotionalArtForVerse, devotionalSourceArt, devotionalSubjectArt } from '@/data/devotionalShareArt';
import { dailyBhaktiMeaningHi, dailyBhaktiShareable, dailyBhaktiVerse, devotionalVerseShareable } from '../dailyBhaktiShare';
import { devotionalBodyHeight, devotionalCardGeometry, devotionalTextHeight, paginateDevotional } from '../devotionalShareLayout';
import { contentByLang, meaningByLang, verseLinesByLang } from '../localize';
import { buildProseShareText } from '../shareText';
import type { Lang } from '@/data/gita/language';
const langs: Lang[] = ['hi', 'en', 'gu', 'kn'];
it('preserves every Daily Bhakti verse and meaning in all four languages in one complete readable image', () => {
  const pool = getVersePool(); expect(pool.length).toBeGreaterThan(1300);
  for (const v of pool) {
    expect(devotionalSourceArt[v.sourceId]).toBeDefined();
    const prepared = dailyBhaktiShareable(v).scopes[0].prepared!;
    for (const lang of langs) {
      const { pages, header: label } = prepared[lang];
      const header = `${contentByLang(lang, v.sourceNameHi, v.sourceNameEn)} · ${label}`;
      expect(pages.map(p => p.devotional!.verse).join('')).toBe(verseLinesByLang(lang, v.textHi, v.textEn, v.labelHi).join('\n'));
      expect(pages.map(p => p.devotional!.meaning).join('')).toBe(meaningByLang(lang, dailyBhaktiMeaningHi(v), v.meaningEn));
      expect(pages).toHaveLength(1);
      for (const { devotional: p } of pages) {
        const body = devotionalBodyHeight(header, p!.verse, p!.meaning, lang);
        expect(devotionalCardGeometry(body, p!.art).height).toBeGreaterThanOrEqual(p!.heroHeight + body + 67);
        expect(p!.art).toBe(devotionalArtForVerse(v));
      }
    }
  }
});
it('gives a stored chaupai couplet one charan per row on the share card', () => {
  const v = getVersePool().find(v => v.sourceId === 'sundarkand' && v.textHi.length === 2 && v.textHi.every(l => /। \S.*॥$/.test(l)))!;
  const prepared = dailyBhaktiShareable(v).scopes[0].prepared!;
  expect(prepared.hi.pages[0].devotional!.verseRows).toEqual(v.textHi.flatMap(l => l.split(/(?<=।) /)));
  for (const lang of ['gu', 'kn'] as Lang[]) expect(prepared[lang].pages[0].devotional!.verseRows).toHaveLength(4);
  const gita = getVersePool().find(v => v.sourceId === 'bhagavad-gita')!;
  expect(dailyBhaktiShareable(gita).scopes[0].prepared!.hi.pages[0].devotional!.verseRows).toBeUndefined();
});
it('maps deity families and per-verse exceptions conservatively', () => {
  // Compare identities, not yesterday's count: an added subject cannot mask a missing one.
  expect([...new Set(Object.values(devotionalSourceArt))].sort()).toEqual([
    'krishna', 'shiva', 'durga', 'saraswati', 'ganesha', 'vishnu', 'hanuman', 'rama', 'surya', 'prayer',
    ...Object.keys(devotionalSubjectArt),
  ].sort());
  expect(devotionalArtForVerse({ sourceId: 'unknown', verseIndex: 0 })).toBe('prayer');
  expect(devotionalArtForVerse({ sourceId: 'gayatri-mantra', verseIndex: 0 })).toBe('surya');
  expect(devotionalArtForVerse({ sourceId: 'vidyarambha-prarthana', verseIndex: 1 })).toBe('ganesha');
  expect(devotionalArtForVerse({ sourceId: 'ratri-shloka', verseIndex: 2 })).toBe('shiva');
});
it('counts a long compound after a short word', () => {
  expect(devotionalTextHeight('aa ' + 'x'.repeat(50), 'en', 26, 35)).toBe(105);
});
it('keeps oversized content complete without creating a second card', () => {
  const meaning = 'This complete sentence must remain. '.repeat(1000);
  const pages = paginateDevotional({ art: 'prayer', lang: 'en', header: 'Prayer', verse: 'Om', meaning });
  expect(pages).toHaveLength(1);
  expect(pages.map(p => p.meaning).join('')).toBe(meaning);
});
it('rejoins exact text slices and signals missing selected pages', () => {
  const v = getVersePool().find(v => v.sourceId === 'shiva-strotam')!;
  for (const lang of langs) {
    const { pages, header } = dailyBhaktiShareable(v).scopes[0].prepared![lang];
    const text = buildProseShareText({ header, pages, indices: pages.map((_, i) => i), lang });
    expect(text).toContain(verseLinesByLang(lang, v.textHi, v.textEn, v.labelHi).join('\n'));
    expect(text).toContain(meaningByLang(lang, v.meaningHi, v.meaningEn));
    if (pages.length > 1 && pages[0].devotional!.meaning) expect(buildProseShareText({ header, pages, indices: [0], lang })).toContain(pages[0].devotional!.meaning + '…');
  }
});

it('keeps the reported Hanuman Ashtak verse and its full meaning together', () => {
  const v = getVersePool().find(v => v.sourceId === 'hanuman-ashtak' && v.verseIndex === 5)!;
  expect(v).toBeDefined();
  for (const lang of langs) {
    const pages = dailyBhaktiShareable(v).scopes[0].prepared![lang].pages;
    expect(pages).toHaveLength(1);
    expect(pages[0].devotional!.meaning).toBe(meaningByLang(lang, v.meaningHi, v.meaningEn));
  }
});

it('keeps the Gita 1.1 card and share meaning in sync across reading scripts', () => {
  const v = getVersePool().find(v => v.sourceId === 'bhagavad-gita' && v.chapter === 1 && v.verseIndex === 0)!;
  const expected = 'धृतराष्ट्र बोले - हे संजय! धर्मभूमि कुरुक्षेत्र में युद्ध की इच्छा से इकट्ठे हुए मेरे और पाण्डु के पुत्रों ने भी क्या किया?';
  expect(v.meaningHi).toContain('(टिप्पणी प0 1.2)');
  expect(dailyBhaktiMeaningHi(v)).toBe(expected);
  const prepared = dailyBhaktiShareable(v).scopes[0].prepared!;
  for (const lang of langs) {
    expect(prepared[lang].pages[0].devotional!.meaning).toBe(meaningByLang(lang, expected, v.meaningEn));
  }
  expect(dailyBhaktiMeaningHi({ ...v, sourceId: 'sundarkand' })).toBe(v.meaningHi);
  const reader = { ...dailyBhaktiVerse(v), meaningHi: v.meaningHi, meaningGu: 'અર્થ (૧.૨)', meaningKn: 'ಅರ್ಥ (೧.೨)' };
  const readerPages = devotionalVerseShareable(reader).scopes[0].prepared!;
  expect(readerPages.hi.pages[0].devotional!.meaning).toBe(v.meaningHi);
  expect(readerPages.gu.pages[0].devotional!.meaning).toBe(reader.meaningGu);
  expect(readerPages.kn.pages[0].devotional!.meaning).toBe(reader.meaningKn);
});

it('retains the explanatory gloss in Gita 2.16 and the verse range in 1.34', () => {
  const gita = getVersePool().filter(v => v.sourceId === 'bhagavad-gita');
  const gloss = gita.find(v => v.chapter === 2 && v.verseIndex === 15)!;
  expect(dailyBhaktiMeaningHi(gloss)).toBe(gloss.meaningHi.replace('(टिप्पणी प0 55) ', ''));
  expect(dailyBhaktiMeaningHi(gloss)).toContain('(सत्ता)');
  const range = gita.find(v => v.chapter === 1 && v.verseIndex === 33)!;
  expect(dailyBhaktiMeaningHi(range)).toBe(range.meaningHi.replace('(टिप्पणी प0 24.1) ', ''));
  expect(dailyBhaktiMeaningHi(range)).toContain('।।1.34 -- 1.35।।');
});
