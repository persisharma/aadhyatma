import { completedEdition, hasRegionalEdition } from '../../../scripts/regionalEditions';
import { regionalMeanings } from '../../utils/regionalMeanings';
import { transliterateDevanagari } from '../../utils/transliterate';
import { MatchRank, normalize } from '../searchNormalize';
import { getKathaLibrary } from '../../panchang/vratCatalog';
import assert from 'node:assert/strict';

import { deities } from '../deities';
import { library } from '../texts';
import { BHAGAVATAM_ID, bhagavatamSelections, bhagavatamVerseCount, getBhagavatamChapter, getBhagavatamVerseReference } from '../bhagavatam';
import { getRamcharitmanasChapter, ramcharitmanasChaptersManifest } from '../ramcharitmanas';
import { contentByLang, verseLinesByLang } from '../../utils/localize';
import { findVerse } from '../versePool';
import { buildEntryStartTarget, buildProgressTarget } from '../../navigation/entryRoutes';
import { readingLinks } from '../readingLinks';
import { VIDHI_ENTRIES } from '../vidhi';
import {
  _resetSearchIndexForTest,
  getSearchIndex,
  runSearch,
  searchSectionText,
  VERSE_RESULT_CAP,
} from '../searchIndex';

_resetSearchIndexForTest();
const index = getSearchIndex();

{
  const entry = library.find(row => row.id === BHAGAVATAM_ID)!;
  assert.equal(entry.verseCount, bhagavatamVerseCount);
  assert.equal(bhagavatamSelections.length, 6);
  const rows = index.verses.filter(row => row.sourceId === BHAGAVATAM_ID);
  assert.equal(rows.length, 18);
  assert.equal(new Set(rows.map(row => row.labelEn)).size, 18);
  assert.deepEqual(buildEntryStartTarget(entry), { screen: 'BhagavatamChapters', params: {} });
  for (const reading of bhagavatamSelections) {
    getBhagavatamChapter(reading.chapter).verses.forEach((verse, verseIndex) => {
      assert.equal(findVerse(BHAGAVATAM_ID, verseIndex, reading.chapter)?.labelEn, `Shloka ${verse.scriptureRef}`);
      assert.equal(verse.sanskrit.length, verse.transliteration.length);
      assert.ok(verse.meaningHi && verse.meaningEn && verse.commentaryHi[0] && verse.commentaryEn[0]);
    });
  }
  const match = runSearch('4.8.55', index).verses.find(hit => hit.entry.sourceId === BHAGAVATAM_ID)?.entry;
  assert.ok(match);
  assert.deepEqual(buildProgressTarget(match), { screen: 'BhagavatamReader', params: { chapter: 4, initialIndex: 1 } });
  const sudama = runSearch('10.81.5', index).verses.find(hit => hit.entry.sourceId === BHAGAVATAM_ID)?.entry;
  assert.ok(sudama);
  assert.deepEqual(buildProgressTarget(sudama), { screen: 'BhagavatamReader', params: { chapter: 3, initialIndex: 1 } });
  assert.equal(getBhagavatamChapter(3).verses[sudama.verseIndex].scriptureRef, '10.81.5');
  const lastCanto = runSearch('१२.१३.२३', index).verses.find(hit => hit.entry.sourceId === BHAGAVATAM_ID)?.entry;
  assert.ok(lastCanto);
  assert.equal(getBhagavatamVerseReference(lastCanto.chapter, lastCanto.verseIndex), '12.13.23');
  assert.equal(findVerse(BHAGAVATAM_ID, lastCanto.verseIndex, lastCanto.chapter)?.labelEn, 'Shloka 12.13.23');

}

// Poet titles and exact doha wording remain discoverable with the correct page.
for (const [query, sourceId, verseIndex] of [
  ['माला फेरत जुग', 'kabir-bhakti-dohe', 2],
  ['देनहार कोउ और', 'rahim-bhakti-dohe', 1],
] as const) {
  const rows = index.verses.filter(v => v.sourceId === sourceId);
  assert.equal(rows.length, 4, `${sourceId} must index all four dohas`);
  const hit = runSearch(query, index).verses.find(h => h.entry.sourceId === sourceId);
  assert.ok(hit, `${query} should find its original couplet`);
  assert.equal(hit.entry.verseIndex, verseIndex);
}
for (const [query, sourceId] of [['Kabir', 'kabir-bhakti-dohe'], ['Rahim', 'rahim-bhakti-dohe']] as const) {
  assert.ok(runSearch(query, index).sections.some(h => h.entry.sourceId === sourceId));
}

// Every visible name and detail must work in the small directory before verse
// indexing finishes. Check exact rank so a word from another field cannot mask a miss.
{
  const directory = { sections: index.sections, deities: index.deities, verses: [] };
  const visible = new Map(library.filter(e => !e.hidden).map(e => [e.id, e]));
  for (const lang of ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const) {
    for (const entry of directory.sections) {
      const { title, subtitle } = searchSectionText(lang, entry);
      const card = visible.get(entry.sourceId);
      if (card) {
        assert.equal(title, contentByLang(lang, card.nameHi, card.nameEn));
        assert.equal(subtitle, contentByLang(lang, card.sub, card.subEn));
      }
      for (const query of [title, subtitle]) {
        const hit = runSearch(query, directory).sections.find(h => h.entry.id === entry.id);
        assert.equal(hit?.rank, MatchRank.EXACT, `${entry.id} (${lang}): ${query}`);
      }
    }
    for (const deity of directory.deities) {
      const query = contentByLang(lang, deity.displayHi, deity.displayEn);
      const hit = runSearch(query, directory).deities.find(h => h.entry.id === deity.id);
      assert.equal(hit?.rank, MatchRank.EXACT, `${deity.id} (${lang}): ${query}`);
    }
  }
}

// Every active, non-hidden section in `library` is represented in the index.
{
  const activeIds = library
    .filter((e) => e.status === 'active' && !e.hidden)
    .map((e) => e.id);
  const indexedSourceIds = new Set(index.sections.map((s) => s.sourceId));
  for (const id of activeIds) {
    assert.ok(
      indexedSourceIds.has(id),
      `library entry '${id}' is missing from search index sections`
    );
  }
}

// Every active, non-hidden section also produces at least one verse entry —
// otherwise the user can't find any verses for that section. Mirrors the
// RULEBOOK §7 contract for new sections.
{
  const activeIds = library
    .filter((e) => e.status === 'active' && !e.hidden)
    .map((e) => e.id);
  const verseSourceIds = new Set(index.verses.map((v) => v.sourceId));
  for (const id of activeIds) {
    assert.ok(
      verseSourceIds.has(id),
      `library entry '${id}' has zero verse entries in the search index — ` +
        `add a new branch in searchIndex.buildVerseEntries() for its shape`
    );
  }
}

// Regional title spellings are individual fields so they rank as exact matches.
{
  const ghaunlo = getKathaLibrary().find(k => k.id === 'bol-choth-ghaunlo-katha')!;
  for (const query of [...ghaunlo.titleAliases!, ghaunlo.titleGu!, ghaunlo.titleKn!, ghaunlo.titleHi, ghaunlo.titleEn]) {
    const [first] = runSearch(query, index).sections;
    assert.equal(first?.entry.sourceId, 'katha:' + ghaunlo.id, query);
    assert.equal(first.rank, MatchRank.EXACT, query);
  }
  for (const query of ['Bahula', 'बहुला']) {
    const [first] = runSearch(query, index).sections;
    assert.equal(first?.entry.sourceId, 'katha:bahula-chauth-katha', query);
    assert.equal(first.rank, MatchRank.PREFIX, query);
  }
}

// Each library entry, published vidhi, reading shortcut and katha gets one section row.
{
  const expectedIds = [
    ...library.filter((entry) => !entry.hidden).map((entry) => entry.id),
    ...VIDHI_ENTRIES.map((entry) => entry.id),
    ...readingLinks.map((entry) => entry.id),
    ...getKathaLibrary().map((entry) => `katha:${entry.id}`),
    'katha-library',
  ];
  assert.deepEqual(index.sections.map((entry) => entry.sourceId).sort(), expectedIds.sort());
}

// Every published vidhi is findable by title and by the "पूजा विधि" keyword,
// and its row carries the vidhi id as sourceId so SearchScreen can route it
// to VidhiDetail. Vidhis are procedures, not texts — they contribute no verse
// entries.
{
  const indexedSourceIds = new Set(index.sections.map((s) => s.sourceId));
  for (const vidhi of VIDHI_ENTRIES) {
    assert.ok(indexedSourceIds.has(vidhi.id), `vidhi '${vidhi.id}' missing from section rows`);
  }
  const verseSourceIds = new Set(index.verses.map((v) => v.sourceId));
  for (const vidhi of VIDHI_ENTRIES) {
    assert.ok(!verseSourceIds.has(vidhi.id), `vidhi '${vidhi.id}' must not produce verse rows`);
  }

  const byTitle = runSearch('घटस्थापना', index);
  assert.ok(
    byTitle.sections.some((h) => h.entry.sourceId === 'navratri-ghatasthapana'),
    'Devanagari title query should find the Ghatasthapana vidhi row'
  );
  const byKeyword = runSearch('पूजा विधि', index);
  for (const vidhi of VIDHI_ENTRIES.filter((entry) => entry.anchor !== 'personal-tithi')) {
    assert.ok(
      byKeyword.sections.some((h) => h.entry.sourceId === vidhi.id),
      `"पूजा विधि" should surface vidhi '${vidhi.id}'`
    );
  }
  assert.ok(
    !byKeyword.sections.some((h) => h.entry.sourceId === 'shraddha-tarpan-vidhi'),
    'the personal remembrance guide must not be mislabeled as puja'
  );
  const byTarpana = runSearch('तर्पण', index);
  assert.ok(
    byTarpana.sections.some((h) => h.entry.sourceId === 'shraddha-tarpan-vidhi'),
    'Tarpana query should find the personal-tithi guide'
  );
  const byLatin = runSearch('karwa chauth', index);
  assert.ok(
    byLatin.sections.some((h) => h.entry.sourceId === 'karwa-chauth-puja'),
    'Latin title query should find the Karwa Chauth vidhi row'
  );
}

// गीता सार (RULEBOOK §29): a theme page is reachable by its saar wording and
// by the corpus shloka, and routes with the theme as `chapter`.
{
  const saarRows = index.verses.filter((v) => v.sourceId === 'gita-saar');
  assert.ok(saarRows.length >= 16, 'gita-saar should index every theme page');
  const byTheme = runSearch('सच्चा प्रेम', index);
  assert.ok(
    byTheme.sections.some((h) => h.entry.sourceId === 'gita-saar') ||
      byTheme.verses.some((h) => h.entry.sourceId === 'gita-saar'),
    'theme title query should surface Gita Saar'
  );
  const bySaar = runSearch('bhāva over size', index);
  const hit = bySaar.verses.find((h) => h.entry.sourceId === 'gita-saar');
  assert.ok(hit, 'a saar phrase should find the Gita Saar page');
  assert.equal(hit!.entry.chapter, 1);
  assert.match(hit!.entry.labelEn, /^Verse 9\.26$/);
}

// Every deity is indexed.
{
  assert.equal(index.deities.length, deities.length);
  assert.ok(index.deities.some((d) => d.deityId === 'saraswati'));
}

// Hanuman query returns multiple sections (chalisa, ashtak, aarti, sankat-mochan).
{
  const res = runSearch('hanuman', index);
  const sectionIds = res.sections.map((h) => h.entry.sourceId);
  assert.ok(sectionIds.includes('hanuman-chalisa'), 'expected hanuman-chalisa in results');
  assert.ok(sectionIds.includes('hanuman-ashtak'), 'expected hanuman-ashtak in results');
  assert.ok(sectionIds.includes('hanuman-aarti'), 'expected hanuman-aarti in results');
  assert.ok(res.deities.some((d) => d.entry.deityId === 'hanuman'));
}

// Devanagari query finds Devanagari verses.
{
  const res = runSearch('हनुमान', index);
  assert.ok(res.sections.length > 0);
}

// Theerth detail prose is searchable, not just temple names/locations.
{
  const res = runSearch('Somraj', index);
  const hit = res.verses.find((v) => v.entry.sourceId === 'famous-theerth');
  assert.ok(hit, 'expected Somnath origin-story text to be indexed under theerth');
  assert.equal(hit.entry.labelEn, 'Somnath');
}

// BG 2.47 query finds the right verse via a partial of the famous line.
{
  const res = runSearch('कर्मण्ये', index);
  const gitaHits = res.verses.filter((v) => v.entry.sourceId === 'bhagavad-gita');
  assert.ok(gitaHits.length > 0, 'expected at least one Gita verse hit');
  const ch2 = gitaHits.find((h) => h.entry.chapter === 2);
  assert.ok(ch2, 'expected a Gita ch.2 hit for `कर्मण्ये`');
}

// IAST-folded query against an IAST corpus. The Gita ships transliteration
// with whitespace between words, so a word-shaped query (`karmany`) hits the
// substring path; a glued-word query would not (by design — we don't strip
// whitespace inside the field).
{
  const res = runSearch('karmany', index);
  const gitaHits = res.verses.filter((v) => v.entry.sourceId === 'bhagavad-gita');
  assert.ok(gitaHits.length > 0, 'IAST query should find Gita verses');
}

// Diacritic-bearing IAST query lands at the same normalized form as the
// ASCII-folded version, so `kṛṣṇa` and `krsna` find the same verses.
{
  const a = runSearch('kṛṣṇa', index);
  const b = runSearch('krsna', index);
  assert.equal(a.verses.length, b.verses.length);
}

// Empty query yields empty results, not a crash.
{
  const res = runSearch('', index);
  assert.equal(res.sections.length, 0);
  assert.equal(res.deities.length, 0);
  assert.equal(res.verses.length, 0);
  assert.equal(res.versesCapped, false);
}

// Whitespace-only query is treated as empty.
{
  const res = runSearch('   ', index);
  assert.equal(res.verses.length, 0);
}

// Verses are capped at VERSE_RESULT_CAP and versesCapped flag is set.
{
  // 'a' is a substring of countless English/IAST words → forces overflow.
  const res = runSearch('a', index);
  assert.ok(res.verses.length <= VERSE_RESULT_CAP);
  if (res.verses.length === VERSE_RESULT_CAP) {
    assert.equal(res.versesCapped, true);
  }
}

// Exact section title outranks substring hits in the same group.
{
  const res = runSearch('hanuman chalisa', index);
  const top = res.sections[0];
  assert.ok(top, 'expected at least one section hit');
  assert.equal(top.entry.sourceId, 'hanuman-chalisa');
}

// PRD-B purpose names are searchable as section metadata, so users can type an
// intent instead of a title.
{
  const res = runSearch('protection', index);
  const sectionIds = res.sections.map((h) => h.entry.sourceId);
  assert.ok(sectionIds.includes('rama-raksha-stotra'), 'protection should find Rama Raksha Stotra');
  assert.ok(sectionIds.includes('durga-saptashati-core'), 'protection should find the Durga Saptashati granth');
}

{
  const res = runSearch('सुरक्षा', index);
  const sectionIds = res.sections.map((h) => h.entry.sourceId);
  assert.ok(sectionIds.includes('rama-raksha-stotra'), 'सुरक्षा should find Rama Raksha Stotra');
}

// Rebuild is idempotent — second call returns the same instance.
{
  const a = getSearchIndex();
  const b = getSearchIndex();
  assert.equal(a, b);
}

// Verse entries carry routing data — sourceId always, chapter for chaptered sections.
{
  const gitaVerses = index.verses.filter((v) => v.sourceId === 'bhagavad-gita');
  assert.ok(gitaVerses.length > 100, 'expected >100 Gita verses indexed');
  for (const v of gitaVerses.slice(0, 5)) {
    assert.ok(v.chapter != null, 'gita verse must carry chapter');
    assert.ok(typeof v.verseIndex === 'number');
  }
  const chalisaVerses = index.verses.filter((v) => v.sourceId === 'hanuman-chalisa');
  assert.ok(chalisaVerses.length > 0);
  // Chalisas have no chapter — should be undefined, not 0.
  assert.equal(chalisaVerses[0]!.chapter, undefined);
}

// Manas uses part numbers as reader chapters. The same stanza numbers recur
// across Kands and Sundarkand has its own, independent reader.
{
  const sourceId = 'ramcharitmanas';
  const hits = index.verses.filter(v => v.sourceId === sourceId);
  assert.equal(hits.length, 6161);
  let cursor = 0;
  for (const part of ramcharitmanasChaptersManifest) {
    const { chapter } = part;
    getRamcharitmanasChapter(chapter).verses.forEach((verse, initialIndex) => {
      const hit = hits[cursor++];
      assert.equal(hit.firstLineHi, verse.lines[0]);
      assert.equal(hit.labelEn, `${part.titleEn.split(' · ')[0]} · ${verse.labelEn}`);
      assert.deepEqual(buildProgressTarget(hit), {
        screen: 'RamcharitmanasReader', params: { chapter, initialIndex },
      });
    });
  }
  assert.equal(cursor, hits.length);
  for (const [chapter, initialIndex, query] of [
    [22, 55, 'गौतम नारि श्राप बस'],
    [53, 50, 'भरतहि बिसरेउ पितु मरन'],
    [74, 63, 'फल भारन नमि बिटप'],
    [78, 63, 'नीलोत्पल तन स्याम'],
    [81, 53, 'नाम पाहरू दिवस निसि'],
    [93, 64, 'मोहि सिखावत ग्यान'],
    [109, 83, 'पुण्यं पापहरं सदा'],
    [109, 83, 'punyam papaharam'],
    [109, 83, 'परम निर्मल प्रेम रूपी जल'],
  ] as const) {
    const v = getRamcharitmanasChapter(chapter).verses[initialIndex];
    const aliases = (['en', 'gu', 'kn', 'te'] as const).map(lang =>
      verseLinesByLang(lang, v.lines, v.linesEn, v.labelHi)[0]);
    for (const text of [query, ...aliases]) {
      const hit = runSearch(text, index).verses.find(h => h.entry.sourceId === sourceId)?.entry;
      assert.ok(hit, text);
      assert.deepEqual(buildProgressTarget(hit), {
        screen: 'RamcharitmanasReader', params: { chapter, initialIndex },
      }, text);
    }
  }
}

// Vālmīki Rāmāyaṇa verses are searchable in Devanagari and in IAST, and every
// hit carries the kāṇḍa as `chapter` so the result row can route into the
// chaptered reader (RULEBOOK §8 Path A).
{
  const valmikiVerses = index.verses.filter((v) => v.sourceId === 'valmiki-ramayan');
  assert.equal(valmikiVerses.length, 28, 'expected the 28 lightweight Valmiki Ramayan search anchors');
  for (const v of valmikiVerses) {
    assert.ok(v.chapter != null, 'valmiki-ramayan verse must carry its kāṇḍa as chapter');
    assert.ok(v.chapter >= 1 && v.chapter <= 7, `unexpected kāṇḍa ${v.chapter}`);
    assert.ok(typeof v.verseIndex === 'number');
  }

  const hindi = runSearch('मा निषाद', index);
  assert.ok(
    hindi.verses.some((h) => h.entry.sourceId === 'valmiki-ramayan'),
    'Devanagari query should reach the Valmiki Ramayan verse'
  );

  const latin = runSearch('anirveda', index);
  assert.ok(
    latin.verses.some((h) => h.entry.sourceId === 'valmiki-ramayan'),
    'IAST-folded query should reach the Valmiki Ramayan verse'
  );

  const section = runSearch('Valmiki Ramayan', index);
  assert.equal(section.sections[0]?.entry.sourceId, 'valmiki-ramayan');
}

// Selected prose is indexed with page references, never fabricated verse labels.
{
  const pages = index.verses.filter(v => v.sourceId === 'garud-puran');
  assert.equal(pages.length, 28);
  assert.ok(pages.every(v => /^Reading \d+ · Page \d+$/.test(v.labelEn)));
  for (const query of ['Sudeva', 'सुदेव', 'पुष्कर']) {
    assert.ok(runSearch(query, index).verses.some(h => h.entry.sourceId === 'garud-puran'), query);
  }
}


// A2: section and all 42 original verse units are searchable.
{
  const verses = index.verses.filter(v => v.sourceId === 'vaishno-devi-chalisa');
  assert.equal(verses.length, 42);
  const result = runSearch('vaishno devi chalisa', index);
  assert.ok(result.sections.some(r => r.entry.sourceId === 'vaishno-devi-chalisa'));
  assert.ok(runSearch('गरुड़ वाहिनी वैष्णवी', index).verses.some(r => r.entry.sourceId === 'vaishno-devi-chalisa' && r.entry.verseIndex === 0));
}

// A1: section and all 43 original verse units are searchable.
{
  const verses = index.verses.filter(v => v.sourceId === 'shani-chalisa');
  assert.equal(verses.length, 43);
  const result = runSearch('shani chalisa', index);
  assert.ok(result.sections.some(r => r.entry.sourceId === 'shani-chalisa'));
  assert.ok(runSearch('जयति जयति शनिदेव दयाला', index).verses.some(r => r.entry.sourceId === 'shani-chalisa' && r.entry.verseIndex === 2));
}

// A3: section and all 42 original verse units are searchable.
{
  const verses = index.verses.filter(v => v.sourceId === 'santoshi-mata-chalisa');
  assert.equal(verses.length, 42);
  const result = runSearch('santoshi mata chalisa', index);
  assert.ok(result.sections.some(r => r.entry.sourceId === 'santoshi-mata-chalisa'));
  assert.ok(runSearch('श्री गणपति पद नाय सिर', index).verses.some(r => r.entry.sourceId === 'santoshi-mata-chalisa' && r.entry.verseIndex === 0));
}

// A4: search includes the complete text, not just forty body stanzas.
{
  const verses = index.verses.filter(v => v.sourceId === 'kali-chalisa');
  assert.equal(verses.length, 57);
  assert.ok(runSearch('kali chalisa', index).sections.some(r => r.entry.sourceId === 'kali-chalisa'));
  assert.ok(runSearch('जय काली जगदम्ब जय', index).verses.some(r => r.entry.sourceId === 'kali-chalisa' && r.entry.verseIndex === 0));
  assert.ok(runSearch('जय तारा जय दक्षिणा', index).verses.some(r => r.entry.sourceId === 'kali-chalisa' && r.entry.verseIndex === 56));
}

// A5: both ends of the complete prayer are discoverable.
{
  assert.equal(index.verses.filter(v => v.sourceId === 'radha-chalisa').length, 43);
  assert.ok(runSearch('radha chalisa', index).sections.some(r => r.entry.sourceId === 'radha-chalisa'));
  assert.ok(runSearch('श्री राधे वृषभानुजा', index).verses.some(r => r.entry.sourceId === 'radha-chalisa' && r.entry.verseIndex === 0));
  assert.ok(runSearch('रसिकेश्वर घनश्याम', index).verses.some(r => r.entry.sourceId === 'radha-chalisa' && r.entry.verseIndex === 42));
}

// The new composition is searchable independently of generic Vishnu aartis.
{
 const index = getSearchIndex();
 assert.equal(index.verses.filter(v => v.sourceId === 'satyanarayan-aarti').length, 9);
 assert.ok(runSearch('satyanarayan aarti', index).sections.some(r => r.entry.sourceId === 'satyanarayan-aarti'));
 assert.ok(runSearch('वैश्य मनोरथ पायो', index).verses.some(r => r.entry.sourceId === 'satyanarayan-aarti' && r.entry.verseIndex === 4));
}

// Aditya Hridayam has one independent library result and its own verses.
{
  const hymnId = 'aditya-hridayam';
  for (const query of ['Aditya Hridayam', 'आदित्य हृदयम्']) {
    const hits = runSearch(query, index).sections.filter((hit) => hit.entry.sourceId === hymnId);
    assert.equal(hits.length, 1, query);
  }
  const verses = index.verses.filter((verse) => verse.sourceId === hymnId);
  assert.equal(verses.length, 31);
  assert.equal(verses[0].verseIndex, 0);
  assert.equal(verses[30].verseIndex, 30);
}

// Canonical reading doors are title-searchable without duplicating verse corpora.
for (const [query, id] of [['Ganesh Atharvashirsha', 'ganesh-atharvashirsha'], ['Katha Library', 'katha-library']]) {
  assert.ok(runSearch(query, index).sections.some((hit) => hit.entry.sourceId === id));
  assert.equal(index.verses.some((verse) => verse.sourceId === id), false);
}

for (const query of ['મનને નિર્મળ', 'ಮನಸ್ಸನ್ನು ನಿರ್ಮಲಗೊಳಿಸಿ', 'मनाचा आरसा उजळून', 'మనసనే అద్దాన్ని']) {
  const hit = runSearch(query, index).verses.find(row => row.entry.sourceId === 'hanuman-chalisa');
  assert.equal(hit?.entry.verseIndex, 0, query);
}

for (const query of ['ગણપતિના શરણે', 'ಗಣಪತಿಯ ಮೊರೆ', 'गणरायाला शरण', 'గణపతిని శరణు']) {
  const hit = runSearch(query, index).verses.find(row => row.entry.sourceId === 'ganesh-sharanam');
  assert.equal(hit?.entry.verseIndex, 0, query);
}

// Medha Suktam appears in the third chapter. A meaning hit must reopen the
// exact passage, even when another chapter uses the same local verse index.
for (const query of ['કમળની માળા પહેરેલા', 'ಕಮಲದ ಮಾಲೆ ಧರಿಸಿದ', 'कमळांच्या माळा घातलेले', 'తామరపూల దండలు ధరించిన']) {
  const hit = runSearch(query, index).verses.find(row => row.entry.sourceId === 'saraswati-stotram');
  assert.equal(hit?.entry.chapter, 3, query);
  assert.equal(hit?.entry.verseIndex, 1, query);
}

// The two library routes share a text but must keep distinct search destinations.
for (const query of ['હૃદયના કુંજમાં', 'ಹೃದಯದ ಕುಂಜದಲ್ಲಿ', 'माझ्या हृदयकुंजात', 'నా హృదయవనంలో']) {
  const { verses } = runSearch(query, index);
  for (const id of ['ram-stuti', 'ram-aarti']) {
    const hit = verses.find(row => row.entry.sourceId === id);
    assert.equal(hit?.entry.chapter, 1, id + ' ' + query);
    assert.equal(hit?.entry.verseIndex, 5, id + ' ' + query);
  }
}

// Use the actual edition and the exact chapter-local position. A matching
// phrase in a different verse must not hide a dropped adapter field.
for (const { id, status, verseCount } of library) {
  if (status !== 'active' || !hasRegionalEdition(id, verseCount)) continue;
  const edition = completedEdition(id);
  assert.ok(edition, id);
  assert.equal(edition.verses.length, verseCount, id);
  const hits = index.verses.filter(v => v.sourceId === id);
  const offsets = new Map<number | undefined, number>();
  for (const verse of edition.verses) {
    const chapter = 'chapter' in verse ? verse.chapter : undefined;
    const offset = offsets.get(chapter) ?? 0;
    offsets.set(chapter, offset + 1);
    const hit = hits.find(v => v.chapter === chapter && v.verseIndex === offset);
    assert.ok(hit, id + '/' + verse.id);
    const regional = regionalMeanings(verse);
    for (const [lang, key] of [
      ['gu', 'meaningGu'], ['kn', 'meaningKn'], ['mr', 'meaningMr'], ['te', 'meaningTe'],
    ] as const) {
      const label = id + '/' + verse.id + ' ' + lang;
      const meaning = regional[key];
      assert.ok(meaning, label);
      assert.notEqual(meaning, transliterateDevanagari(verse.meaningHi, lang), label);
      assert.ok(hit.fieldsNorm.includes(normalize(meaning)), label);
    }
  }
}
