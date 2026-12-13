/**
 * Every Granth reads its verse number once — in the pill, like the Gītā.
 *
 * Sundarkand showed "चौपाई २१·५" in the pill AND "॥5॥" closing the verse,
 * because its page did not hand its label to `verseLinesByLang`. This walks
 * every verse of every active Granth through the same label each reader page
 * passes, and fails if a closing ॥N॥ would still be shown. It also holds the
 * content defects found with it: verse numbers left in the romanization
 * (Sundarkand's ".39(ka)") or at the end of a meaning ("॥39 (क)॥"), and the
 * "भावार्थ:-" hyphen left on Hindi meanings.
 *
 * A new Granth must be added to `READERS`, or this test fails.
 * Run: npx tsx --test src/data/__tests__/granthVerseParity.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { library } from '../texts';
import { verseLinesByLang } from '../../utils/localize';
import { getGitaChapter, gitaChaptersManifest } from '../gita';
import { bhagavatamAdhyayas, bhagavatamSkandhas, getBhagavatamChapter, bhagavatamChaptersManifest, getBhagavatamVerseReference } from '../bhagavatam';
import { getSundarkandChapter, sundarkandChaptersManifest } from '../sundarkand';
import { getRamcharitmanasChapter, ramcharitmanasChaptersManifest } from '../ramcharitmanas';
import { getStuti, type StutiId } from '../stuti';

type Shown = { id: string; deva: readonly string[]; latin: readonly string[]; label: string; meaningHi?: string; meanings?: readonly (string | undefined)[] };

const DATA = join(__dirname, '..');
const stutiVerses = (ids: StutiId[]): Shown[] =>
  ids.flatMap((sid) =>
    getStuti(sid).verses.map((v) => ({
      id: `${sid}:${v.id}`,
      deva: v.lines,
      latin: v.linesEn,
      label: v.labelHi,
      meaningHi: v.meaningHi,
    }))
  );

/** What each Granth's reader page passes as the label (see the page named). */
const READERS: Record<string, (() => Shown[]) | 'prose' | 'refs-gita'> = {
  // GitaVersePage: reference = scriptureRef ?? chapter.number
  'bhagavad-gita': () =>
    gitaChaptersManifest.flatMap((c) =>
      getGitaChapter(c.chapter).verses.map((v) => ({
        id: v.id, deva: v.sanskrit, latin: v.transliteration, label: `${v.chapter}.${v.number}`, meaningHi: v.meaningHi,
      }))
    ),
  'srimad-bhagavatam': () =>
    bhagavatamChaptersManifest.flatMap((c) =>
      (getBhagavatamChapter(c.chapter).verses as { number: number; scriptureRef?: string; sanskrit: string[]; transliteration: string[]; meaningHi: string }[]).map((v) => ({
        id: `${c.chapter}.${v.number}`, deva: v.sanskrit, latin: v.transliteration, label: v.scriptureRef ?? `${c.chapter}.${v.number}`, meaningHi: v.meaningHi,
      }))
    ),
  // GitaSaarVersePage shows Gītā shlokas by their own chapter.number — held by 'bhagavad-gita'.
  'gita-saar': 'refs-gita',
  // GarudPuranPage: editorial prose pages, no recited verse lines.
  'garud-puran': 'prose',
  // Katha Vachan is a Hindi prose manuscript with occasional cited recitations.
  'katha-vachan': 'prose',
  // SundarkandVersePage (Rāmcharitmānas and Vālmīki re-export it): labelHi
  sundarkand: () =>
    sundarkandChaptersManifest.flatMap((c) =>
      getSundarkandChapter(c.chapter).verses.map((v) => ({
        id: v.id, deva: v.lines, latin: v.linesEn, label: v.labelHi, meaningHi: v.meaningHi, meanings: [v.meaningEn, v.meaningGu, v.meaningKn],
      }))
    ),
  ramcharitmanas: () =>
    ramcharitmanasChaptersManifest.flatMap((c) =>
      getRamcharitmanasChapter(c.chapter).verses.map((v) => ({ id: v.id, deva: v.lines, latin: v.linesEn, label: v.labelHi, meaningHi: v.meaningHi }))
    ),
  // The app reads generated parts of these masters (valmikiAssets.test.ts keeps them equal).
  'valmiki-ramayan': () =>
    readdirSync(join(DATA, 'valmiki-ramayan'))
      .filter((f) => /^chapter-\d+\.json$/.test(f))
      .flatMap((f) => (JSON.parse(readFileSync(join(DATA, 'valmiki-ramayan', f), 'utf8')).verses as { id: string; lines: string[]; linesEn: string[]; labelHi: string; meaningHi: string }[]))
      .map((v) => ({ id: v.id, deva: v.lines, latin: v.linesEn, label: v.labelHi, meaningHi: v.meaningHi })),
  // VersePage (StutiReader): labelHi
  'durga-saptashati-core': () => stutiVerses(Array.from({ length: 13 }, (_, i) => `durga-saptashati-chapter-${i + 1}` as StutiId)),
  'kabir-bhakti-dohe': () => stutiVerses(['kabir-bhakti-dohe']),
  'rahim-bhakti-dohe': () => stutiVerses(['rahim-bhakti-dohe']),
};

const CLOSING_NUMBER = /(?:॥|।।|\|\|)\s*[0-9०-९.]+\s*[कख]?\s*(?:॥|।।|\|\|)\s*$/u;
const granths = library.filter((e) => e.category === 'granth' && e.status === 'active').map((e) => e.id);

test('every active Granth has a reader mapping here', () => {
  assert.deepEqual(granths.filter((id) => !(id in READERS)), []);
});

for (const id of granths) {
  const reader = READERS[id];
  if (typeof reader !== 'function') continue;
  const verses = reader();

  test(`${id}: the verse number shows only in the pill (hi/en/gu/kn)`, () => {
    assert.ok(verses.length > 0);
    const twice: string[] = [];
    for (const v of verses) {
      const last = [...v.deva].reverse().find((l) => l.trim()) ?? '';
      if (!CLOSING_NUMBER.test(last)) continue;
      for (const lang of ['hi', 'en', 'gu', 'kn'] as const) {
        const shown = verseLinesByLang(lang, v.deva, v.latin, v.label).join(' ');
        if (/[0-9०-९૦-૯೦-೯]/u.test(shown)) twice.push(`${v.id} [${v.label}] ${lang}`);
      }
    }
    assert.deepEqual(twice.slice(0, 10), [], `${twice.length} verse renders repeat the pill's number`);
  });

  test(`${id}: the romanization carries no verse number`, () => {
    const bad = verses.flatMap((v) => v.latin.filter((l) => /[0-9]/.test(l)).map((l) => `${v.id}: ${l}`));
    assert.deepEqual(bad.slice(0, 10), []);
  });

  test(`${id}: a meaning does not repeat the verse number`, () => {
    // The Mānas क/ख dohā meanings ended "…भजन कीजिए॥39 (क)॥".
    const bad = verses.flatMap((v) =>
      [v.meaningHi, ...(v.meanings ?? [])]
        .filter((m): m is string => !!m && /॥\s*[0-9०-९]+[^॥]{0,6}॥\s*$/u.test(m.trim()))
        .map((m) => `${v.id}: …${m.slice(-20)}`)
    );
    assert.deepEqual(bad.slice(0, 10), [], `${bad.length} meanings end in a verse number`);
  });

  test(`${id}: no Hindi meaning starts with the "भावार्थ:-" hyphen`, () => {
    // An en/em dash (—, –) is the Gita Press mark for a sentence continued from
    // the previous verse and stays; only the ASCII hyphen is scraping residue.
    const bad = verses.filter((v) => /^\s*-/.test(v.meaningHi ?? '')).map((v) => v.id);
    assert.deepEqual(bad.slice(0, 10), [], `${bad.length} meanings start with "-"`);
  });
}

test('Bhagavatam has every adhyaya with ordered canonical references and bundled Sanskrit', () => {
  assert.deepEqual(bhagavatamSkandhas.map(skandha => skandha.length), [
    19, 10, 33, 31, 26, 19, 15, 24, 24, 90, 31, 13,
  ]);
  let previousId = 6;
  for (const chapter of bhagavatamAdhyayas) {
    const { canto, chapter: adhyaya } = chapter.scriptureChapter;
    assert.equal(chapter.chapter, ++previousId);
    const loaded = getBhagavatamChapter(chapter.chapter);
    assert.equal(loaded.verses.length, chapter.verseCount);
    for (const [index, verse] of loaded.verses.entries()) {
      const reference = `${canto}.${adhyaya}.${index + 1}`;
      assert.equal(verse.scriptureRef, reference);
      assert.equal(getBhagavatamVerseReference(chapter.chapter, index), reference);
      assert.ok(verse.sanskrit.length > 0);
      assert.equal(verse.sanskrit.length, verse.transliteration.length);
      assert.ok(verse.transliteration.every(line => !/[\u0900-\u097f]/.test(line)));
    }
  }
});
