import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getSundarkandChapter, sundarkandChaptersManifest } from '../sundarkand';
import { getShivaStrotamChapter, shivaStrotamChaptersManifest } from '../shiva-strotam';
import { getDurgaStotramChapter, durgaStotramChaptersManifest } from '../durga-stotram';
import { getSaraswatiStotramChapter, saraswatiStotramChaptersManifest } from '../saraswati-stotram';
import { getGaneshStotramChapter, ganeshStotramChaptersManifest } from '../ganesh-stotram';
import { getVishnuSahasranamaChapter, vishnuSahasranamaChaptersManifest } from '../vishnu-sahasranama';
import { getHanumanAshtakChapter, hanumanAshtakChaptersManifest } from '../hanuman-ashtak';
import { getKrishnaStotramChapter, krishnaStotramChaptersManifest } from '../krishna-stotram';
import { getBajrangBaanChapter, bajrangBaanChaptersManifest } from '../bajrang-baan';
import { getRamStutiChapter, ramStutiChaptersManifest } from '../ram-stuti';
import { getRamcharitmanasChapter, ramcharitmanasChaptersManifest } from '../ramcharitmanas';

/**
 * These eleven corpora used to validate themselves in an IIFE at the bottom of
 * their `index.ts`, which ran the moment anything imported the module. That was
 * two costs in one: it forced every chapter payload to be eagerly imported (so
 * reading a manifest title dragged the whole corpus onto the launch path), and
 * it walked every verse before the first frame.
 *
 * The payloads are behind `require()` thunks now — see any of the index files —
 * so the walk has to live somewhere that may freely load everything. That is
 * here. The assertions below are the same ones the IIFEs made, generalised:
 * chapter numbering, declared-vs-actual verse counts, manifest/payload
 * agreement, unique verse ids, non-empty text and meanings.
 *
 * `verseCounts.test.ts` is the companion: it pins the totals `texts.ts` renders
 * without loading any of this.
 */
type Verse = {
  id: string;
  chapter?: number;
  lines?: readonly string[];
  sanskrit?: readonly string[];
  meaningHi: string;
  meaningEn: string;
};
type Chapter = {
  chapter: number;
  titleHi: string;
  titleEn: string;
  verseCount: number;
  verses: readonly Verse[];
};
type Summary = { chapter: number; titleHi: string; titleEn: string; verseCount: number };

const CORPORA: readonly {
  id: string;
  manifest: readonly Summary[];
  get: (chapter: number) => Chapter;
}[] = [
  { id: 'sundarkand', manifest: sundarkandChaptersManifest, get: getSundarkandChapter },
  { id: 'shiva-strotam', manifest: shivaStrotamChaptersManifest, get: getShivaStrotamChapter },
  { id: 'durga-stotram', manifest: durgaStotramChaptersManifest, get: getDurgaStotramChapter },
  { id: 'saraswati-stotram', manifest: saraswatiStotramChaptersManifest, get: getSaraswatiStotramChapter },
  { id: 'ganesh-stotram', manifest: ganeshStotramChaptersManifest, get: getGaneshStotramChapter },
  { id: 'vishnu-sahasranama', manifest: vishnuSahasranamaChaptersManifest, get: getVishnuSahasranamaChapter },
  { id: 'hanuman-ashtak', manifest: hanumanAshtakChaptersManifest, get: getHanumanAshtakChapter },
  { id: 'krishna-stotram', manifest: krishnaStotramChaptersManifest, get: getKrishnaStotramChapter },
  { id: 'bajrang-baan', manifest: bajrangBaanChaptersManifest, get: getBajrangBaanChapter },
  { id: 'ram-stuti', manifest: ramStutiChaptersManifest, get: getRamStutiChapter },
  { id: 'ramcharitmanas', manifest: ramcharitmanasChaptersManifest, get: getRamcharitmanasChapter },
];

for (const { id, manifest, get } of CORPORA) {
  test(`${id}: every chapter agrees with its manifest entry`, () => {
    assert.ok(manifest.length > 0, `${id}: manifest is empty`);
    const seenIds = new Set<string>();

    manifest.forEach((entry, i) => {
      const c = get(i + 1);
      assert.equal(c.chapter, i + 1, `${id}: chapter at index ${i} is numbered ${c.chapter}`);
      assert.equal(
        c.verses.length,
        c.verseCount,
        `${id}: chapter ${c.chapter} declares ${c.verseCount} verses but carries ${c.verses.length}`
      );
      assert.deepEqual(
        { chapter: entry.chapter, titleHi: entry.titleHi, titleEn: entry.titleEn, verseCount: entry.verseCount },
        { chapter: c.chapter, titleHi: c.titleHi, titleEn: c.titleEn, verseCount: c.verseCount },
        `${id}: manifest entry ${i + 1} drifts from the chapter payload — the manifest is what the ` +
          'launch path reads, so a drift here is a wrong verse count on a library row'
      );
      assert.ok(c.titleHi.trim() && c.titleEn.trim(), `${id}: chapter ${c.chapter} has an empty title`);

      for (const v of c.verses) {
        assert.ok(!seenIds.has(v.id), `${id}: duplicate verse id '${v.id}'`);
        seenIds.add(v.id);
        if (v.chapter !== undefined) {
          assert.equal(v.chapter, c.chapter, `${id}: verse ${v.id} claims chapter ${v.chapter}`);
        }
        const text = v.lines ?? v.sanskrit ?? [];
        assert.ok(text.length > 0, `${id}: verse '${v.id}' has no text lines`);
        assert.ok(
          v.meaningHi.trim() || v.meaningEn.trim(),
          `${id}: verse '${v.id}' has an empty meaning in both languages`
        );
      }
    });
  });

  test(`${id}: the chapter getter rejects out-of-range chapters`, () => {
    assert.throws(() => get(0), new RegExp(id));
    assert.throws(() => get(manifest.length + 1), new RegExp(id));
  });
}

// VishnuSahasranamaReaderScreen stores progress, bookmarks and japam against each
// verse's ARRAY SLOT while DISPLAYING verses in `number` order (the closing chapter
// restored verses out of reading order). That slot↔reading-order round-trip only
// holds when every chapter numbers its verses exactly {0,1,…,n-1}. A future content
// edit that skips a number or starts at 1 would silently scroll to — and save — the
// wrong verse, with no crash. Pin the invariant so CI catches such an edit.
test('vishnu-sahasranama: each chapter numbers verses 0-based and gap-free', () => {
  vishnuSahasranamaChaptersManifest.forEach((_, i) => {
    const c = getVishnuSahasranamaChapter(i + 1);
    const numbers = c.verses.map((v) => (v as { number?: unknown }).number);
    assert.ok(
      numbers.every((n) => typeof n === 'number' && Number.isInteger(n)),
      `vishnu-sahasranama: chapter ${c.chapter} has a verse missing an integer 'number'`
    );
    assert.deepEqual(
      [...(numbers as number[])].sort((a, b) => a - b),
      Array.from({ length: c.verses.length }, (_, k) => k),
      `vishnu-sahasranama: chapter ${c.chapter} must number its ${c.verses.length} verses {0..${c.verses.length - 1}} — ` +
        'the reader maps array slot ↔ reading order by this, so a gap or 1-based start scrolls/saves the wrong verse'
    );
  });
});

test('Manas has continuous numbered groups, including split dohas, through the final Uttar shlokas', () => {
  const totals = [1951, 1647, 355, 193, 343, 800, 872];
  const closes = [361, 326, 46, 30, 60, 121, 130];
  const chapters = ramcharitmanasChaptersManifest;
  assert.equal(chapters.length, 109);
  for (const [index, last] of closes.entries()) {
    const parts = chapters.filter(c => c.kanda === index + 1);
    assert.deepEqual(parts.map(c => c.part), parts.map((_, i) => i + 1));
    let next = 0;
    const verses = parts.flatMap(c => {
      assert.equal(c.first, next);
      next = c.last + 1;
      const pages = getRamcharitmanasChapter(c.chapter).verses;
      for (const v of pages) {
        assert.ok(v.meaningHi.trim() && v.meaningEn.trim(), v.id);
        assert.equal(v.lines.length, v.linesEn.length, v.id);
        assert.ok(v.linesEn.every(l => l.trim() && !/[ऀ-ॿ0-9|]/u.test(l)), v.id);
        assert.ok(v.lines.every(l => l.trim() && !/[A-Za-z0-9]/u.test(l)), v.id);
        assert.doesNotMatch(JSON.stringify(v), /https?:|www\.|referenceUrls|baseText/i);
      }
      return pages;
    });
    assert.equal(next, last + 1);
    assert.equal(verses.length, totals[index]);
    const numbered = verses.filter(v => (v.section === 'doha' || v.section === 'sortha') && v.stanza > 0 && v.numInSection);
    assert.deepEqual([...new Set(numbered.map(v => v.numInSection))], Array.from({ length: last }, (_, i) => i + 1));
    assert.ok(numbered.every(v => v.numInSection === v.stanza));
  }
  assert.match(getRamcharitmanasChapter(2).verses[44].lines.join(' '), /सीय राममय सब जग जानी/);
  assert.match(getRamcharitmanasChapter(109).verses.at(-1)!.lines.join(' '), /पुण्यं पापहरं/);
});
