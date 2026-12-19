import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getSearchIndex,
  peekSearchIndex,
  searchProgress,
  type SearchIndex,
  warmSearchIndex,
  runSearch,
  _resetSearchIndexForTest,
} from '../searchIndex';
import { library } from '../texts';
import { aartiIdByIndex } from '../aarti/ids';

test('Katha payloads load on demand, with a separate indexing step per story', async () => {
  const manifest = require('../katha-vachan/chapters-manifest.json') as { verseCount: number }[];
  const paths = manifest.map((_, index) =>
    require.resolve(`../katha-vachan/chapter-${String(index + 1).padStart(2, '0')}.json`));
  assert.ok(paths.every(path => !require.cache[path]), 'importing search must leave the stories cold');
  const firstSlice: number[] = [];
  let slice = 0;
  const index = await warmSearchIndex(async () => {
    slice++;
    if (require.cache[paths[firstSlice.length]]) firstSlice.push(slice);
  }, 0);
  assert.equal(firstSlice.length, manifest.length);
  for (let chapter = 1; chapter < manifest.length; chapter++) {
    assert.ok(firstSlice[chapter] - firstSlice[chapter - 1] >= manifest[chapter - 1].verseCount);
  }
  const result = runSearch('गाण्डीव हाथ से सरक रहा है', index).verses.find(hit => hit.entry.sourceId === 'katha-vachan');
  assert.equal(result?.entry.chapter, 1);
  assert.equal(result.entry.verseIndex, 0);
});

/** The reference: one uninterrupted synchronous build. */
function referenceSnapshot(): string {
  _resetSearchIndexForTest();
  return JSON.stringify(getSearchIndex());
}

/**
 * The warm-up must produce EXACTLY the index the synchronous build produces —
 * it is the same job, only paused. If these ever diverged, search results would
 * silently depend on whether the user tapped before or after the warm-up
 * finished, which is the worst kind of bug to chase.
 */
test('a sliced build is byte-identical to an uninterrupted one — at any budget', async () => {
  const reference = referenceSnapshot();
  // Budget 0: every unit is its own slice, the most interruptions possible.
  for (const budget of [0, 8, 50]) {
    _resetSearchIndexForTest();
    const warmed = await warmSearchIndex(async () => {}, budget);
    assert.equal(JSON.stringify(warmed), reference, `budget ${budget} ms produced a different index`);
  }
});

test('a warmed index is the one later callers get back', async () => {
  _resetSearchIndexForTest();
  const warmed = await warmSearchIndex();
  assert.equal(getSearchIndex(), warmed, 'getSearchIndex() rebuilt instead of using the warmed index');
  assert.equal(peekSearchIndex(), warmed);
});

test('peekSearchIndex never does work', () => {
  _resetSearchIndexForTest();
  assert.equal(peekSearchIndex(), null);
  assert.equal(peekSearchIndex(), null, 'peeking must not start or advance the build');
});

/**
 * Slicing per library ENTRY was too coarse: the Gītā alone was ~225 ms, over a
 * dozen frames, in one piece. The heavy sources now yield per chapter / per
 * temple, so with a zero budget there must be far more slices than entries.
 */
test('the build is sliced finer than one-entry-per-slice', async () => {
  _resetSearchIndexForTest();
  const entries = library.filter((e) => !e.hidden && e.status === 'active').length;
  let slices = 0;
  await warmSearchIndex(async () => {
    slices += 1;
  }, 0);
  // 18 Gītā chapters, 16 Sundarkand chapters and 71+ temple units alone add
  // over a hundred slices on top of one per entry.
  assert.ok(slices > entries + 100, `expected sub-entry slicing, got ${slices} slices for ${entries} entries`);
});

test('concurrent callers share ONE job and resolve to the same index', async () => {
  const reference = referenceSnapshot();
  _resetSearchIndexForTest();
  // The background walk and the Search screen both warm the index; each
  // advances the same job, so between them every unit is done exactly once.
  const [a, b] = await Promise.all([warmSearchIndex(async () => {}, 0), warmSearchIndex(async () => {}, 0)]);
  assert.equal(a, b, 'two callers produced two different indexes');
  assert.equal(JSON.stringify(a), reference, 'sharing the job duplicated or dropped work');
});

test('a tap mid-warm FINISHES the warm-up\'s work instead of starting over', async () => {
  const reference = referenceSnapshot();
  _resetSearchIndexForTest();
  let tapped: unknown = null;
  let slices = 0;
  const warm = warmSearchIndex(async () => {
    slices += 1;
    // After some real progress, the user opens Search and needs it now.
    if (slices === 40) tapped = getSearchIndex();
  }, 0);
  const warmed = await warm;
  assert.equal(warmed, tapped, 'the warm-up and the tap ended with different indexes');
  assert.equal(JSON.stringify(warmed), reference, 'resuming mid-build changed the result');
  assert.equal(slices, 40, 'the warm-up kept working after the tap had already finished the job');
});

test('search works off a warmed index', async () => {
  _resetSearchIndexForTest();
  const index = await warmSearchIndex();
  const res = runSearch('हनुमान', index);
  assert.ok(res.sections.length > 0, 'expected section hits from the warmed index');
});

test('release snapshot preserves all search fields, rankings, caps and progressive lookup', async () => {
  const { compileSearch } = await import('../../../scripts/build-search');
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const folder = mkdtempSync(join(tmpdir(), 'vedansh-search-'));
  try {
    _resetSearchIndexForTest(null);
    const original = getSearchIndex();
    const built = compileSearch(original);
    const path = join(folder, 'snapshot.cjs');
    writeFileSync(path, built.source);
    const data: import('../searchPostings').SearchSnapshot = require(path).snapshot;
    const { gzipSync, deflateRawSync, inflateRawSync } = await import('node:zlib');
    const { inflateSync } = await import('fflate');
    // Exercise every bitmap with the app inflater, including rarely queried
    // spellings. Compare against the previous fixed strategy on the same bytes.
    let savings = 0;
    for (const encoded of data.postings) {
      const packed = Buffer.from(encoded, 'base64');
      const raw = inflateRawSync(packed);
      assert.equal(raw.length, Math.ceil(data.count / 32) * 4);
      assert.deepEqual(Buffer.from(inflateSync(packed)), raw);
      const previous = deflateRawSync(raw, { level: 9 });
      assert.ok(packed.length <= previous.length);
      savings += previous.length - packed.length;
    }
    assert.ok(savings > 0, 'expected smaller posting lists');
    // Release modules are also checked in real Hermes exports. This cheap
    // source budget detects accidental reintroduction of full reader copies.
    assert.ok(gzipSync(built.source).length < 2_800_000, 'compressed search module exceeded 2.8 MB');
    const { unpack, createFold } = await import('../searchPostings');
    const chunks = data.chunks.flatMap(chunk => {
      const encoded = chunk();
      assert.ok(inflateRawSync(Buffer.from(encoded, 'base64')).length <= 96 * 1024, 'oversized verse chunk');
      return unpack<unknown[]>(encoded);
    });
    assert.equal(chunks.length, original.verses.length);
    const shared = new Set([
      'sundarkand', 'ramcharitmanas', 'durga-saptashati-core', ...aartiIdByIndex,
      ...library.filter(entry => entry.category === 'chalisa').map(entry => entry.id),
    ]);
    assert.deepEqual(chunks.filter(Array.isArray).map(row => row[0]),
      original.verses.filter(row => shared.has(row.sourceId)).map(row => row.id));
    assert.ok(chunks.some(row => (row as { reuseBody?: boolean }).reuseBody));
    const fold = createFold(data.maps[0]);
    assert.equal(fold('   ' + 'a'.repeat(4096) + '    b '), 'a'.repeat(4096) + ' b');
    assert.equal(data.version, built.version);
    _resetSearchIndexForTest(data);
    const titles = searchProgress();
    assert.equal(titles.verses.length, 0);
    assert.deepEqual(titles.sections, JSON.parse(JSON.stringify(original.sections)));
    assert.deepEqual(titles.deities, JSON.parse(JSON.stringify(original.deities)));
    assert.ok(runSearch('hanuman chalisa', titles).sections.length);
    for (const title of ['કબીરના ભક્તિભર્યા દોહા', 'ಕಬೀರರ ಭಕ್ತಿಯ ದೋಹಾಗಳು', 'कबीरांचे भक्तिपर दोहे', 'కబీరు భక్తి దోహాలు']) {
      assert.equal(runSearch(title, titles).sections[0]?.entry.sourceId, 'kabir-bhakti-dohe');
    }
    assert.ok(runSearch('हनुमान', titles).deities.length);
    let partial: SearchIndex | undefined;
    const ready = await warmSearchIndex(async () => {}, 0, p => { partial ??= p; });
    assert.ok(partial?.partial);
    assert.equal(partial.verses.length, 1);
    assert.ok(runSearch(original.verses[0].labelEn, partial).verses.length);
    assert.equal(ready, peekSearchIndex());
    assert.ok(ready.lookup);
    assert.equal(ready.verses.length, original.verses.length);
    original.verses.forEach((row, i) => {
      const stored = ready.verses[i];
      assert.equal(stored.id, row.id);
      assert.equal(stored.norm, row.norm);
      assert.deepEqual(stored.fieldsNorm, row.fieldsNorm);
      assert.equal(stored.firstLineHi, row.firstLineHi);
      assert.equal(stored.firstLineEn, row.firstLineEn);
      assert.equal(stored.labelHi, row.labelHi);
      assert.equal(stored.labelEn, row.labelEn);
      assert.equal(stored.templeId, row.templeId);
      assert.equal(stored.chapter, row.chapter);
      assert.equal(stored.verseIndex, row.verseIndex);
    });
    const summary = (q: string, index: SearchIndex) => {
      const { verses, versesCapped } = runSearch(q, index);
      return { hits: verses.map(h => [h.entry.id, h.rank]), versesCapped };
    };
    const manas = original.verses.filter(v => v.sourceId === 'ramcharitmanas');
    assert.ok(manas.length >= 6161);
    for (const q of ['', 'r', 'ra', 'ram', 'राम', 'रामचरितमानस', 'हनुमान', 'કૃષ્ણ', 'ರಾಮ', 'రామ',
      'Somnath', 'गौतम नारि श्राप बस', 'गणेश', 'कर्म', 'Kṛṣṇa', '4.8.55', '१०.८१.५', 'गाण्डीव हाथ से सरक रहा है', 'zzzqqq',
      ...[31, 32, 63, 64, 1023, 1024].map(i => original.verses[i].firstLineHi),
      ...manas[4000].fieldsNorm.filter(f => /[\u0a80-\u0cff]/.test(f)),
      manas[0].firstLineHi, manas[3456].fieldsNorm[6], manas[manas.length - 1].firstLineEn]) {
      assert.deepEqual(summary(q, ready), summary(q, original), q);
    }
    // An unreadable postings list falls back to the canonical scorer.
    _resetSearchIndexForTest({ ...data, postings: [] });
    assert.deepEqual(summary('राम', getSearchIndex()), summary('राम', original));
    const modified = { ...original, verses: original.verses.map(v => v === manas[0]
      ? { ...v, firstLineHi: v.firstLineHi + '!' } : v) };
    assert.notEqual(compileSearch(modified).version, built.version);
    _resetSearchIndexForTest({ ...data, schema: data.schema + 1 });
    assert.equal(searchProgress().lookup, undefined);
    _resetSearchIndexForTest({ ...data, chunks: [data.chunks[0], () => 'bad'] });
    const recovered = getSearchIndex();
    assert.equal(recovered.lookup, undefined);
    assert.equal(recovered.verses.length, original.verses.length);
    assert.deepEqual(summary('राम', recovered), summary('राम', original));
  } finally {
    _resetSearchIndexForTest();
    rmSync(folder, { recursive: true, force: true });
  }
});
