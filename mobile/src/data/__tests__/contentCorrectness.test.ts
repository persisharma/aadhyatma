import { createHash } from 'node:crypto';
/**
 * Content correctness validation tests.
 * Verifies all religious content against internet-verified canonical sources.
 * Run: npx tsx src/data/__tests__/contentCorrectness.test.ts
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { library } from '../texts';
import { deityCatalog as deities } from '../deities';
import { categories } from '../categories';
import { purposes } from '../purposes';
import {
  discoveryMeta,
  getTodayRecommendationsForDate,
  textsForPurpose,
} from '../discoveryMeta';
import { deityEssays } from '../deityEssays';
import { getRuleById } from '../../panchang/vratCatalog';
import { isChapteredSource, chaptersForSource } from '../routine/chapters';
import { japamMantras } from '../japam';
import { AUDIO_TRACKS } from '../audio/tracks';
import { SADHANA_PROGRAMS } from '../sadhana/programs';

const DATA = join(__dirname, '..');
const TRANSLATIONS = join(DATA, '..', '..', '.translations');

function readJson(rel: string) {
  return JSON.parse(readFileSync(join(DATA, rel), 'utf8'));
}

function readTranslationJson(rel: string) {
  return JSON.parse(readFileSync(join(TRANSLATIONS, rel), 'utf8'));
}

const VERIFIED_NATIVE_MEANING_SECTIONS = [
  {
    id: 'hanuman-chalisa',
    fusionFile: 'hanuman-chalisa.fusion.json',
    dataFiles: ['hanuman-chalisa/hanuman-chalisa.json'],
  },
  {
    id: 'shiv-chalisa',
    fusionFile: 'shiv-chalisa.fusion.json',
    dataFiles: ['shiv-chalisa/shiv-chalisa.json'],
  },
  {
    id: 'ganesh-chalisa',
    fusionFile: 'ganesh-chalisa.fusion.json',
    dataFiles: ['ganesh-chalisa/ganesh-chalisa.json'],
  },
  {
    id: 'durga-chalisa',
    fusionFile: 'durga-chalisa.fusion.json',
    dataFiles: ['durga-chalisa/durga-chalisa.json'],
  },
  {
    id: 'aartis',
    fusionFile: 'aartis.fusion.json',
    dataFiles: [
      'aarti/aarti-kunj-bihari.json',
      'aarti/hanuman-aarti.json',
      'aarti/jai-ambe-gauri.json',
      'aarti/jai-ganesh-deva.json',
      'aarti/om-jai-jagdish.json',
      'aarti/om-jai-shiv-omkara.json',
      'aarti/saraswati-aarti.json',
    ],
  },
] as const;

// ─── 1. Deity type correctness ───────────────────────────────────────────────

const omJaiJagdish = readJson('aarti/om-jai-jagdish.json');
assert.equal(omJaiJagdish.deity, 'vishnu', 'Om Jai Jagdish deity should be vishnu');
assert.doesNotMatch(JSON.stringify(omJaiJagdish), /स्वमी/, 'Om Jai Jagdish should spell स्वामी correctly');

const japam = readJson('japam/japam.json');
const gayatri = japam.mantras.find((m: any) => m.id === 'gayatri-mantra');
assert.ok(gayatri, 'Gayatri mantra should exist');
assert.deepEqual(gayatri.deities, ['savitr'], 'Gayatri deity should be savitr');

// Rule 10.9: deity display names must be the recognizable devotional name.
// The 'savitr' tag is theologically correct, but users identify this deity as Gayatri.
const savitrDeity = deities.find((d) => d.id === 'savitr');
assert.ok(savitrDeity, 'savitr deity should exist in deities array');
assert.equal(savitrDeity.nameEn, 'Maa Gayatri', 'Rule 10.9: savitr deity must display as "Maa Gayatri", not "Savitr Deva"');
assert.equal(savitrDeity.nameHi, 'माँ गायत्री', 'Rule 10.9: savitr deity must display as "माँ गायत्री", not "सवितृ देव"');

// Vishnu Sahasranama is a hymn to Vishnu (the thousand names of Vishnu), so it
// must surface under the Vishnu deity — not Krishna/Rama (his avatars). Guards
// the #99 retag from regressing back to ['krishna', 'rama'].
const vishnuSahasranama = library.find((entry) => entry.id === 'vishnu-sahasranama');
assert.ok(vishnuSahasranama, 'vishnu-sahasranama should exist in library');
assert.deepEqual(
  vishnuSahasranama.deities,
  ['vishnu'],
  'Vishnu Sahasranama must be tagged under the Vishnu deity only'
);

// Newly-added discoverable content must carry addedInVersion, or NewContentContext
// seeds it as already-known for upgrading users and the NEW badge never shows.
for (const id of ['saraswati-stotram', 'saraswati-aarti', 'vidyarambha-prarthana', 'lakshmi-chalisa', 'om-jai-lakshmi-mata', 'jay-adhya-shakti', 'shani-aarti', 'dattatreya-aarti', 'surya-chalisa']) {
  const entry = library.find((e) => e.id === id);
  assert.ok(entry, `${id} should exist in library`);
  assert.ok(entry.addedInVersion, `${id} must set addedInVersion so upgraders see its NEW badge`);
}
// The sanskar batch debuted together, so every sanskar entry must carry addedInVersion.
for (const entry of library.filter((e) => e.category === 'sanskar')) {
  assert.ok(entry.addedInVersion, `sanskar entry ${entry.id} must set addedInVersion`);
}

// ─── 2. Aarti verse counts (verified from internet) ─────────────────────────

const hanumanAarti = readJson('aarti/hanuman-aarti.json');
assert.ok(
  hanumanAarti.verses.length >= 13,
  `Hanuman Aarti should have >= 13 verses, got ${hanumanAarti.verses.length}`
);

const sankatMochan = readJson('hanuman-ashtak/chapter-01.json');
assert.ok(
  sankatMochan.verses.length >= 9,
  `Sankat Mochan Hanuman Ashtak should have >= 9 verses (8 pada + doha), got ${sankatMochan.verses.length}`
);

const standaloneAshtakamEntries = library.filter((entry) =>
  /ashtak/i.test(`${entry.id} ${entry.nameEn}`)
);
assert.ok(standaloneAshtakamEntries.length >= 1, 'expected standalone Ashtak/Ashtakam entries');
for (const entry of standaloneAshtakamEntries) {
  assert.equal(
    entry.category,
    'ashtakam',
    `${entry.id} is a standalone Ashtak/Ashtakam and must live under the Ashtakam category`
  );
}

const rudrashtakam = readJson('ashtakam/rudrashtakam.json');
assert.equal(
  rudrashtakam.verses.length,
  9,
  'Rudrashtakam should include the 8-verse hymn and its concluding phalashruti'
);
assert.ok(
  rudrashtakam.verses[0].lines[0].startsWith('नमामीशमीशाननिर्वाणरूपं'),
  'Rudrashtakam should preserve the Ramcharitmanas opening'
);
assert.equal(
  rudrashtakam.verses.at(-1)?.labelEn,
  'Phalashruti · 9',
  'Rudrashtakam verse 9 should be identified as the phalashruti'
);
for (const verse of rudrashtakam.verses) {
  assert.equal(
    verse.lines.length,
    verse.linesEn.length,
    `Rudrashtakam ${verse.id} Devanagari/IAST display rows should remain aligned`
  );
  assert.ok(
    verse.meaningHi.trim() && verse.meaningEn.trim(),
    `Rudrashtakam ${verse.id} should include bilingual meaning and significance`
  );
}

const jaiAmbeGauri = readJson('aarti/jai-ambe-gauri.json');
assert.ok(
  jaiAmbeGauri.verses.length >= 12,
  `Jai Ambe Gauri should have >= 12 verses, got ${jaiAmbeGauri.verses.length}`
);

const aartiKunjBihari = readJson('aarti/aarti-kunj-bihari.json');
assert.ok(
  aartiKunjBihari.verses.length >= 4 && aartiKunjBihari.verses.length <= 6,
  `Aarti Kunj Bihari should have 4-6 verses (4 canonical + refrain), got ${aartiKunjBihari.verses.length}`
);

const jaiGaneshDeva = readJson('aarti/jai-ganesh-deva.json');
assert.ok(
  jaiGaneshDeva.verses.length >= 5,
  `Jai Ganesh Deva should have >= 5 verses, got ${jaiGaneshDeva.verses.length}`
);

const omJaiShivOmkara = readJson('aarti/om-jai-shiv-omkara.json');
assert.ok(
  omJaiShivOmkara.verses.length >= 8,
  `Om Jai Shiv Omkara should have >= 8 verses, got ${omJaiShivOmkara.verses.length}`
);
for (const v of omJaiShivOmkara.verses) {
  assert.equal(v.lines.length, 2, `Om Jai Shiv Omkara ${v.id} should stay as 2 display rows`);
  assert.equal(v.linesEn.length, 2, `Om Jai Shiv Omkara ${v.id} romanization should stay as 2 display rows`);
}

// ─── 3. Sankat Mochan has correct Tulsidas refrain ───────────────────────────

const SM_REFRAIN = 'संकटमोचन नाम तिहारो';
const smBodyVerses = sankatMochan.verses.filter((v: any) => v.number >= 0 && v.number <= 7);
for (const v of smBodyVerses) {
  const lines = v.sanskrit || v.lines || [];
  const lastLine = lines[lines.length - 1];
  assert.ok(
    lastLine.includes(SM_REFRAIN),
    `Sankat Mochan verse ${v.id} should end with refrain "${SM_REFRAIN}", got: "${lastLine.slice(-60)}"`
  );
}

// ─── 4. No fabricated Hanuman Aarti closing ──────────────────────────────────

const FABRICATED_LINE = 'हनुमत बीर सकल दुख भावे';
for (const v of hanumanAarti.verses) {
  for (const line of v.lines) {
    assert.ok(
      !line.includes(FABRICATED_LINE),
      `Hanuman Aarti should NOT contain fabricated line "${FABRICATED_LINE}"`
    );
  }
}

// ─── 5. No Devanagari in transliteration fields ──────────────────────────────

const DEVANAGARI_RANGE = /[ऀ-ॿ]/;

function checkNoDevanagariInTranslit(dir: string, fieldName: string) {
  const files = readdirSync(join(DATA, dir)).filter(f => f.endsWith('.json') && f !== 'chapters-manifest.json');
  for (const file of files) {
    const data = readJson(`${dir}/${file}`);
    const verses = data.verses || [];
    for (const v of verses) {
      const translitLines: string[] = v[fieldName] || v.transliteration || [];
      for (let i = 0; i < translitLines.length; i++) {
        assert.ok(
          !DEVANAGARI_RANGE.test(translitLines[i]),
          `${dir}/${file} verse ${v.id || v.number} ${fieldName}[${i}] contains Devanagari: "${translitLines[i].slice(0, 60)}..."`
        );
      }
    }
  }
}

checkNoDevanagariInTranslit('sundarkand', 'linesEn');
checkNoDevanagariInTranslit('gita', 'transliteration');

for (const file of collectJsonFiles()) {
  const data = readJson(file);
  const verses = data.verses || data.mantras || [];
  for (const v of verses) {
    const translitLines: string[] = v.linesEn || v.transliteration || [];
    for (let i = 0; i < translitLines.length; i++) {
      assert.ok(
        !DEVANAGARI_RANGE.test(translitLines[i]),
        `${file} verse ${v.id || v.number || v.nameEn} transliteration[${i}] contains Devanagari: "${translitLines[i].slice(0, 60)}..."`
      );
    }
  }
}

// ─── 6. Display romanization style stays readable ───────────────────────────

const READABLE_AARTI_ROMANIZATION_BAD_PATTERNS = [
  [/\baaratee\b/i, 'aarti'],
  [/\bhanumaana\b/i, 'Hanuman'],
  [/\bhanumaanajee\b/i, 'Hanumanji'],
  [/\basura dala\b/i, 'asur dal'],
  [/\bsantajana\b/i, 'santjan'],
  [/\bjagadeeshajee\b/i, 'Jagdishji'],
  [/\bsvaamee\b/i, 'Swami'],
  [/\bkoee nara\b/i, 'koi nar'],
] as const;

for (const file of collectJsonFiles('aarti')) {
  const data = readJson(file);
  for (const v of data.verses || []) {
    for (const line of (v.linesEn || [])) {
      assert.match(line, /^[\"'‘“]?[A-Z]/, `${file} verse ${v.id || v.number} linesEn should preserve display capitalization: "${line}"`);
      assert.doesNotMatch(
        line,
        /\|$/,
        `${file} verse ${v.id || v.number} linesEn should not end with generated pipe punctuation: "${line}"`
      );
      for (const [pattern, preferred] of READABLE_AARTI_ROMANIZATION_BAD_PATTERNS) {
        assert.doesNotMatch(
          line,
          pattern,
          `${file} verse ${v.id || v.number} linesEn should use readable "${preferred}" style: "${line}"`
        );
      }
    }
  }
}

// ─── 6. Gita commentary corruption checks ───────────────────────────────────

const QUESTION_AS_COMMA = /[a-z]\? [a-zA-Z]/g;
const BENGALI_DANDA = /৷/g;

let questionAsCommaCount = 0;
let bengaliDandaCount = 0;

for (let ch = 1; ch <= 18; ch++) {
  const chStr = String(ch).padStart(2, '0');
  const data = readJson(`gita/chapter-${chStr}.json`);
  for (const v of data.verses) {
    for (const line of (v.commentaryEn || [])) {
      const matches = line.match(QUESTION_AS_COMMA);
      if (matches) questionAsCommaCount += matches.length;
    }
    for (const line of (v.commentaryHi || [])) {
      const matches = line.match(BENGALI_DANDA);
      if (matches) bengaliDandaCount += matches.length;
    }
  }
}

assert.ok(
  questionAsCommaCount < 10,
  `Gita commentaryEn should have < 10 "? as comma" instances, got ${questionAsCommaCount}`
);

assert.equal(
  bengaliDandaCount, 0,
  `Gita commentaryHi should have 0 Bengali dandas, got ${bengaliDandaCount}`
);

// ─── 7. BG 18.2 meaningHi is not placeholder ────────────────────────────────

const ch18 = readJson('gita/chapter-18.json');
const bg18_2 = ch18.verses.find((v: any) => v.number === 2 || v.id === 'bg-18-2');
assert.ok(bg18_2, 'BG 18.2 should exist');
assert.ok(
  !bg18_2.meaningHi.includes('Hindi Translation By Swami Ramsukhdas'),
  'BG 18.2 meaningHi should not be a placeholder'
);

// ─── 8. Gita transliteration line counts match Sanskrit ──────────────────────

const TRANSLITERATION_SPILLOVER_PAIRS = [
  [1, 5], [1, 20], [1, 26],
  [5, 8], [5, 27],
  [10, 33],
  [11, 19], [11, 26],
  [12, 3],
  [16, 15],
  [18, 36],
];

for (const [ch, verseNum] of TRANSLITERATION_SPILLOVER_PAIRS) {
  const chStr = String(ch).padStart(2, '0');
  const data = readJson(`gita/chapter-${chStr}.json`);
  const verse = data.verses.find((v: any) => v.number === verseNum);
  if (!verse) continue;
  const sanskritLines = verse.sanskrit?.length || 0;
  const translitLines = verse.transliteration?.length || 0;
  assert.equal(
    translitLines, sanskritLines,
    `Gita ${ch}.${verseNum}: transliteration lines (${translitLines}) should equal sanskrit lines (${sanskritLines})`
  );
}

// ─── 9. Durga Chalisa starts with canonical opening ─────────────────────────

const durgaChalisa = readJson('durga-chalisa/durga-chalisa.json');
const firstChaupai = durgaChalisa.verses.find((v: any) => v.type === 'chaupai' && v.number === 1);
assert.ok(firstChaupai, 'Durga Chalisa should have chaupai 1');
assert.ok(
  firstChaupai.lines[0].includes('नमो नमो दुर्गे सुख करनी'),
  `Durga Chalisa chaupai 1 should start with "नमो नमो दुर्गे सुख करनी", got: "${firstChaupai.lines[0]}"`
);

// ─── 10. Shiv Chalisa opening doha spelling ──────────────────────────────────

const shivChalisa = readJson('shiv-chalisa/shiv-chalisa.json');
const shivDoha2 = shivChalisa.verses.find((v: any) => v.type === 'doha' && v.number === 2);
assert.ok(shivDoha2, 'Shiv Chalisa should have doha 2');
const shivAllText = shivDoha2.lines.join(' ');
assert.ok(
  shivAllText.includes('दीनदयाला') || shivAllText.includes('दीन दयाला'),
  `Shiv Chalisa doha 2 should have "दीनदयाला" (with long ii), got: "${shivDoha2.lines[0]}"`
);

// ─── 10a. Gayatri Chalisa canonical structure & opening ──────────────────────

const gayatriChalisa = readJson('gayatri-chalisa/gayatri-chalisa.json');
assert.equal(
  gayatriChalisa.verses.length,
  43,
  'Gayatri Chalisa should have 43 verses (2 opening dohas + 40 chaupais + 1 closing doha)'
);
assert.equal(
  gayatriChalisa.verses.filter((v: any) => v.type === 'chaupai').length,
  40,
  'Gayatri Chalisa should have exactly 40 chaupais'
);
const gayatriFirstChaupai = gayatriChalisa.verses.find(
  (v: any) => v.type === 'chaupai' && v.number === 1
);
assert.ok(gayatriFirstChaupai, 'Gayatri Chalisa should have chaupai 1');
assert.ok(
  gayatriFirstChaupai.lines[0].includes('भूर्भुवः स्वः'),
  `Gayatri Chalisa chaupai 1 should open with the Vyahriti "भूर्भुवः स्वः", got: "${gayatriFirstChaupai.lines[0]}"`
);
const gayatriClosing = gayatriChalisa.verses.find((v: any) => v.section === 'closing');
assert.ok(
  gayatriClosing?.lines.join(' ').includes('यह चालीसा भक्ति'),
  'Gayatri Chalisa closing doha should be the canonical phala-shruti'
);

// ─── 10c. Ram / Krishna / Vishnu / Saraswati Chalisa structure & openings ─────
// The four deity chalisas added to close the per-deity coverage gap. Each is the
// canonical 40-chaupai form; verse text is verbatim from the sources declared in
// each file's `source.referenceUrls`.

const NEW_CHALISAS = [
  {
    file: 'ram-chalisa/ram-chalisa.json',
    name: 'Ram Chalisa',
    total: 43,
    opening: 'श्री रघुबीर भक्त हितकारी',
    closing: 'राम चालीसा जो पढ़े',
  },
  {
    file: 'krishna-chalisa/krishna-chalisa.json',
    name: 'Krishna Chalisa',
    total: 43,
    opening: 'जय यदुनंदन जय जगवंदन',
    closing: 'यह चालीसा कृष्ण का',
  },
  {
    file: 'vishnu-chalisa/vishnu-chalisa.json',
    name: 'Vishnu Chalisa',
    total: 41,
    opening: 'नमो विष्णु भगवान खरारी',
    closing: null,
  },
  {
    file: 'saraswati-chalisa/saraswati-chalisa.json',
    name: 'Saraswati Chalisa',
    total: 43,
    opening: 'जय श्री सकल बुद्धि बलरासी',
    closing: 'रामसागर',
  },
] as const;

for (const c of NEW_CHALISAS) {
  const data = readJson(c.file);
  assert.equal(data.verses.length, c.total, `${c.name} should have ${c.total} verses`);
  assert.equal(data.verses.length, data.counts.totalVerses, `${c.name} verses.length must match counts.totalVerses`);
  assert.equal(
    data.verses.filter((v: any) => v.type === 'chaupai').length,
    40,
    `${c.name} should have exactly 40 chaupais`
  );
  const first = data.verses.find((v: any) => v.type === 'chaupai' && v.number === 1);
  assert.ok(first, `${c.name} should have chaupai 1`);
  assert.ok(
    first.lines[0].includes(c.opening),
    `${c.name} chaupai 1 should open with "${c.opening}", got: "${first.lines[0]}"`
  );
  if (c.closing) {
    const closingText = data.verses
      .filter((v: any) => v.section === 'closing')
      .flatMap((v: any) => v.lines)
      .join(' ');
    assert.ok(
      closingText.includes(c.closing),
      `${c.name} closing doha should contain "${c.closing}", got: "${closingText}"`
    );
  }
}

// ─── 10d. Lakshmi Chalisa + Om Jai Lakshmi Mata (1.5.0) ──────────────────────
// Recovered verbatim from the 2026-06-23 two-source collation. The Ramdas
// recension carries 39 chaupais; it must never be padded to 40 (§11.5), so it
// stays out of NEW_CHALISAS above, which pins exactly 40.
{
  const data = readJson('lakshmi-chalisa/lakshmi-chalisa.json');
  const entry = library.find((e) => e.id === 'lakshmi-chalisa');
  assert.ok(entry, 'lakshmi-chalisa should be in library');
  assert.deepEqual(entry.deities, ['lakshmi'], 'lakshmi-chalisa must be tagged under the Lakshmi deity (Rule 11.4)');
  assert.equal(data.verses.length, 43, 'Lakshmi Chalisa: doha + sortha + 39 chaupais + 2 closing dohas');
  assert.equal(data.verses.length, data.counts.totalVerses, 'Lakshmi Chalisa verses.length must match counts.totalVerses');
  assert.equal(data.verses.filter((v: any) => v.type === 'chaupai').length, 39, 'Lakshmi Chalisa keeps its 39 verified chaupais');
  assert.ok(data.verses[0].lines[0].includes('मातु लक्ष्मी करि कृपा'), 'Lakshmi Chalisa opens with its canonical doha');
  const closing = data.verses.filter((v: any) => v.section === 'closing').flatMap((v: any) => v.lines).join(' ');
  assert.ok(closing.includes('रामदास'), 'Lakshmi Chalisa closes with the Ramdas signature doha');
  assert.ok(data.source.referenceUrls.length >= 2, 'Lakshmi Chalisa cites ≥ 2 sources');

  const aarti = readJson('aarti/om-jai-lakshmi-mata.json');
  const aartiEntry = library.find((e) => e.id === 'om-jai-lakshmi-mata');
  assert.ok(aartiEntry, 'om-jai-lakshmi-mata should be in library');
  assert.equal(aarti.deity, 'lakshmi', 'Om Jai Lakshmi Mata aarti deity should be lakshmi');
  assert.deepEqual(aartiEntry.deities, ['lakshmi'], 'om-jai-lakshmi-mata must be tagged under the Lakshmi deity');
  assert.equal(aarti.verses.length, 8, 'Om Jai Lakshmi Mata: refrain + 7 stanzas');
  assert.equal(aartiEntry.verseCount, aarti.verses.length, 'library verseCount matches the aarti payload');
  assert.ok(aarti.verses[0].lines[0].startsWith('ॐ जय लक्ष्मी माता'), 'Om Jai Lakshmi Mata opens with its refrain');
  assert.ok(aarti.source.referenceUrls.length >= 2, 'Om Jai Lakshmi Mata cites ≥ 2 sources');
}

// ─── 10b. Gayatri Mata Aarti canonical structure & refrain ───────────────────

// ─── Surya Chalisa: the two witnesses agree apart from a recorded reading ───
{
  const data = readJson('surya-chalisa/surya-chalisa.json');
  const entry = library.find((e) => e.id === 'surya-chalisa');
  assert.ok(entry, 'surya-chalisa should be in library');
  assert.deepEqual(entry.deities, ['surya']);
  assert.equal(entry.addedInVersion, '1.5.2');
  assert.equal(data.verses.length, 42);
  assert.equal(data.counts.totalVerses, 42);
  assert.equal(data.verses.filter((v: any) => v.type === 'chaupai').length, 40);
  assert.ok(data.verses[0].lines[0].startsWith('कनक बदन कुण्डल मकर'));
  assert.ok(data.source.referenceUrls.length >= 2);
  assert.ok(data.source.baseText.includes('जोजन याको'));
  assert.ok(data.verses.every((v: any) => v.lines.length === v.linesEn.length && v.meaningHi && v.meaningEn));
}


const gayatriAarti = readJson('aarti/gayatri-aarti.json');
assert.equal(
  gayatriAarti.verses.length,
  12,
  'Gayatri Mata Aarti should have 12 verses (2 refrains + 10 stanzas)'
);
assert.equal(
  gayatriAarti.verses.filter((v: any) => v.type === 'stanza').length,
  10,
  'Gayatri Mata Aarti should have exactly 10 stanzas'
);
assert.equal(gayatriAarti.deity, 'savitr', 'Gayatri Mata Aarti deity should be savitr (Maa Gayatri)');
const gayatriAartiRefrain = gayatriAarti.verses.find((v: any) => v.type === 'refrain');
assert.ok(gayatriAartiRefrain, 'Gayatri Mata Aarti should open with a refrain');
assert.ok(
  gayatriAartiRefrain.lines[0].includes('जयति जय गायत्री माता'),
  `Gayatri Mata Aarti refrain should be "जयति जय गायत्री माता", got: "${gayatriAartiRefrain.lines[0]}"`
);

// ─── 10e. Khatu Shyam Chalisa canonical structure & opening ──────────────────
// The "श्री गुरु चरण ध्यान धर" composition (1 doha + 40 chaupais + 1 doha). The
// longer "Khatu Dham Sikar" chalisa is a different text and must not be merged in.

const khatuShyamChalisa = readJson('khatu-shyam-chalisa/khatu-shyam-chalisa.json');
assert.equal(khatuShyamChalisa.verses.length, 42, 'Khatu Shyam Chalisa should have 42 verses');
assert.equal(
  khatuShyamChalisa.verses.length,
  khatuShyamChalisa.counts.totalVerses,
  'Khatu Shyam Chalisa verses.length must match counts.totalVerses'
);
assert.equal(
  khatuShyamChalisa.verses.filter((v: any) => v.type === 'chaupai').length,
  40,
  'Khatu Shyam Chalisa should have exactly 40 chaupais'
);
assert.ok(
  khatuShyamChalisa.verses[0].section === 'opening' &&
    khatuShyamChalisa.verses[0].lines[0].startsWith('श्री गुरु चरण ध्यान धर'),
  `Khatu Shyam Chalisa should open with "श्री गुरु चरण ध्यान धर", got: "${khatuShyamChalisa.verses[0].lines[0]}"`
);
assert.ok(
  khatuShyamChalisa.verses
    .find((v: any) => v.type === 'chaupai' && v.number === 1)
    ?.lines[0].startsWith('श्याम-श्याम भजि बारंबारा'),
  'Khatu Shyam Chalisa chaupai 1 should be "श्याम-श्याम भजि बारंबारा"'
);
assert.ok(
  khatuShyamChalisa.verses.at(-1).section === 'closing' &&
    khatuShyamChalisa.verses.at(-1).lines[0].startsWith('श्याम सलोने साँवरे'),
  'Khatu Shyam Chalisa should close with the "श्याम सलोने साँवरे" doha'
);
assert.deepEqual(
  library.find((e) => e.id === 'khatu-shyam-chalisa')?.deities,
  ['krishna'],
  'khatu-shyam-chalisa must be tagged under the Krishna deity only'
);

// ─── 10d. Khatu Shyam Aarti canonical structure & refrain ───────────────────
// Opening refrain is the identity anchor from
// docs/content-parity/chalisa-aarti-existing-deities.md. Tagged krishna: no
// separate Shyam deity id exists or should be introduced for it.

const khatuShyamAarti = readJson('aarti/khatu-shyam-aarti.json');
assert.equal(
  khatuShyamAarti.verses.length,
  8,
  'Khatu Shyam Aarti should have 8 verses (opening refrain + 6 stanzas + closing refrain)'
);
assert.equal(
  khatuShyamAarti.verses.filter((v: any) => v.type === 'stanza').length,
  6,
  'Khatu Shyam Aarti should have exactly 6 stanzas'
);
assert.equal(khatuShyamAarti.deity, 'krishna', 'Khatu Shyam Aarti deity should be krishna');
assert.ok(
  khatuShyamAarti.verses[0].type === 'refrain' &&
    khatuShyamAarti.verses[0].lines[0].startsWith('ॐ जय श्री श्याम हरे'),
  `Khatu Shyam Aarti should open with the refrain "ॐ जय श्री श्याम हरे", got: "${khatuShyamAarti.verses[0].lines[0]}"`
);
assert.ok(
  khatuShyamAarti.verses.at(-1).type === 'refrain' &&
    khatuShyamAarti.verses.at(-1).lines.join(' ').includes('निज भक्तों के तुमने'),
  'Khatu Shyam Aarti should close with its closing refrain'
);
assert.deepEqual(
  library.find((e) => e.id === 'khatu-shyam-aarti')?.deities,
  ['krishna'],
  'khatu-shyam-aarti must be tagged under the Krishna deity only'
);

// ─── 10e. Jay Adhya Shakti canonical structure ──────────────────────────────
// Shivanand Swami's Gujarati Amba aarti, stored in Devanagari so the gu reading
// language restores the Gujarati exactly. Closing positions 18–21 follow
// the maintainer's order: unity, signature, service, mandap.

const jayAdhyaShakti = readJson('aarti/jay-adhya-shakti.json');
assert.equal(jayAdhyaShakti.verses.length, 21, 'Jay Adhya Shakti should have 21 stanzas');
assert.ok(
  jayAdhyaShakti.verses.every((v: any) => v.type === 'stanza' && v.lines.at(-1) === '॥ ॐ जयो जयो मा जगदंबे ॥'),
  'every Jay Adhya Shakti stanza should end with its printed cue'
);
assert.ok(
  jayAdhyaShakti.verses[0].lines[0].startsWith('जय आद्या शक्ति'),
  `Jay Adhya Shakti should open with "जय आद्या शक्ति", got: "${jayAdhyaShakti.verses[0].lines[0]}"`
);
assert.ok(
  jayAdhyaShakti.verses[18].lines.join(' ').includes('भणे शिवानंद स्वामी'),
  'Jay Adhya Shakti displays its jas-18 signature at position 19'
);
assert.ok(
  jayAdhyaShakti.verses.slice(17).map((v: any) => v.lines[0]).every(
    (line: string, i: number) => line.startsWith(['एकमे एक स्वरूप', 'शिवशक्तिनी आरती', 'भाव न जाणुं', 'मानो मंडप लाल गुलाल'][i])
  ),
  'Jay Adhya Shakti closing order is unity, signature, service, mandap'
);
assert.ok(
  jayAdhyaShakti.verses.every((v: any) => /[\u0A80-\u0AFF]/.test(v.meaningGu ?? '')),
  'every Jay Adhya Shakti stanza should carry an authored Gujarati meaning'
);
assert.equal(jayAdhyaShakti.deity, 'durga', 'Jay Adhya Shakti deity should be durga (Amba)');
assert.deepEqual(
  library.find((e) => e.id === 'jay-adhya-shakti')?.deities,
  ['durga'],
  'jay-adhya-shakti must be tagged under the Durga deity only'
);
assert.equal(
  library.find((e) => e.id === 'jay-adhya-shakti')?.verseCount,
  jayAdhyaShakti.verses.length,
  'jay-adhya-shakti library verseCount matches the payload'
);

// ─── 10f. Shani Aarti two-source collation ───────────────────────────────────
const shaniAarti = readJson('aarti/shani-aarti.json');
assert.equal(shaniAarti.deity, 'shani');
assert.equal(shaniAarti.verses.length, 5, 'Shani Aarti has the five published stanzas');
assert.equal(shaniAarti.counts.totalVerses, shaniAarti.verses.length);
assert.ok(shaniAarti.verses[0].lines[0].startsWith('जय जय श्री शनिदेव भक्तन हितकारी'));
assert.ok(shaniAarti.verses.at(-1).lines[0].startsWith('देव दनुज ऋषि मुनि'));
assert.ok(shaniAarti.source.referenceUrls.length >= 2);
assert.deepEqual(library.find((e) => e.id === 'shani-aarti')?.deities, ['shani']);
assert.equal(library.find((e) => e.id === 'shani-aarti')?.verseCount, 5);
assert.equal(library.find((e) => e.id === 'shani-aarti')?.addedInVersion, '1.5.2');

// ─── 10g. Marathi Dattatreya Aarti two-source collation ──────────────────────
const dattatreyaAarti = readJson('aarti/dattatreya-aarti.json');
assert.equal(dattatreyaAarti.deity, 'dattatreya');
assert.equal(dattatreyaAarti.language, 'mr-en', 'the source language must stay explicit');
assert.equal(dattatreyaAarti.verses.length, 5, 'four stanzas and one refrain');
assert.equal(dattatreyaAarti.counts.totalVerses, dattatreyaAarti.verses.length);
assert.ok(dattatreyaAarti.verses[0].lines[0].startsWith('त्रिगुणात्मक त्रैमूर्ति दत्त हा जाणा'));
assert.equal(dattatreyaAarti.verses[1].type, 'refrain');
assert.ok(dattatreyaAarti.verses.at(-1).lines.at(-1).startsWith('एका जनार्दनी श्री दत्तध्यान'));
assert.ok(dattatreyaAarti.source.referenceUrls.length >= 2);
assert.deepEqual(library.find((e) => e.id === 'dattatreya-aarti')?.deities, ['dattatreya']);
assert.equal(library.find((e) => e.id === 'dattatreya-aarti')?.verseCount, 5);
assert.equal(library.find((e) => e.id === 'dattatreya-aarti')?.addedInVersion, '1.5.2');

// ─── 11. Library labels are precise about excerpts and verse types ───────────

const libraryById = new Map(library.map((entry) => [entry.id, entry]));

assert.equal(libraryById.get('hanuman-chalisa')?.sub, '40 चौपाई + 3 दोहा · अर्थ सहित');
assert.equal(libraryById.get('shiv-chalisa')?.sub, '40 चौपाई + 3 दोहा · अर्थ सहित');
assert.equal(libraryById.get('ganesh-chalisa')?.sub, '40 चौपाई + 3 दोहा · अर्थ सहित');
assert.equal(libraryById.get('gayatri-chalisa')?.sub, '40 चौपाई + 3 दोहा · अर्थ सहित');
assert.equal(libraryById.get('durga-chalisa')?.sub, '40 चौपाई + 1 दोहा · अर्थ सहित');
assert.equal(libraryById.get('khatu-shyam-chalisa')?.sub, '40 चौपाई + 2 दोहा · अर्थ सहित');
assert.equal(libraryById.get('sundarkand')?.sub, '16 अनुभाग · 354 पद');
const ramcharitmanas = libraryById.get('ramcharitmanas');
assert.equal(ramcharitmanas?.nameHi, 'रामचरितमानस');
assert.equal(ramcharitmanas?.nameEn, 'Ramcharitmanas');
assert.match(ramcharitmanas?.sub || '', /^मंगलाचरण · /);
assert.match(ramcharitmanas?.subEn || '', /^Mangalacharan · /);
assert.doesNotMatch(ramcharitmanas?.sub || '', /अंश|Excerpt/i);
assert.doesNotMatch(libraryById.get('vishnu-sahasranama')?.nameHi || '', /अंश/);
assert.equal(libraryById.get('vishnu-sahasranama')?.sub, 'पूर्ण सहस्रनाम · आरम्भ और फलश्रुति सहित');
assert.equal(libraryById.get('vishnu-sahasranama')?.subEn, 'Complete thousand-name hymn with invocation and closing verses');
assert.equal(libraryById.get('durga-stotram')?.nameHi, 'दुर्गा स्तोत्रम्');
assert.match(libraryById.get('durga-stotram')?.sub || '', /चयनित/);

// Vālmīki Rāmāyaṇa ships the complete 648-sarga digital corpus for the declared
// Southern-recension numbering. Counts, sources, references, and the merged-row
// repair contract must stay aligned across the registry, manifest, and payloads.
{
  const entry = libraryById.get('valmiki-ramayan');
  assert.ok(entry, 'valmiki-ramayan must exist in the library');
  assert.doesNotMatch(entry.sub, /चयनित/, 'Hindi sub must not describe the complete corpus as selected');
  assert.doesNotMatch(entry.subEn || '', /selected/i, 'English sub must not describe it as selected');
  assert.match(entry.sub, /648 सर्ग/, 'Hindi sub must declare all 648 sargas');
  assert.match(entry.subEn || '', /648 sargas/, 'English sub must declare all 648 sargas');

  const manifest = readJson('valmiki-ramayan/chapters-manifest.json') as {
    chapter: number;
    sargaCount: number;
    verseCount: number;
  }[];
  let shipped = 0;
  let shippedSargas = 0;
  const references = new Set<string>();
  const VALMIKI_SITE_CHROME = new Set(['Hindu Dharma', 'हिन्दू धर्म', 'मिथक व लोकथाएं', 'पुस्तकें व साहित्य']);
  const blankHi: Record<number, number> = {};
  const blankEn: Record<number, number> = {};
  for (const summary of manifest) {
    const file = `valmiki-ramayan/chapter-0${summary.chapter}.json`;
    const chapter = readJson(file) as {
      verseCount: number;
      sargaCount: number;
      source?: {
        baseText?: string;
        canonicalEdition?: string;
        canonicalEditionUrls?: string[];
        canonicalEditionStatus?: string;
        referenceUrls?: string[];
        notes?: string;
        retrievedOn?: string;
      };
      verses: {
        id: string;
        reference: string;
        lines: string[];
        linesEn: string[];
        meaningHi: string;
        meaningEn: string;
      }[];
    };
    assert.equal(chapter.verses.length, summary.verseCount, `${file}: verse count drift`);
    assert.equal(chapter.sargaCount, summary.sargaCount, `${file}: sarga count drift`);
    assert.ok(chapter.source?.baseText?.trim(), `${file}: missing source.baseText (RULEBOOK §11.2)`);
    assert.ok(chapter.source?.retrievedOn?.trim(), `${file}: missing source.retrievedOn`);
    assert.ok(
      (chapter.source?.referenceUrls?.length ?? 0) >= 2,
      `${file}: needs ≥2 reference sources (RULEBOOK §11.1)`
    );
    assert.match(chapter.source?.notes || '', /complete 648-sarga/i, `${file}: must declare corpus scope`);
    assert.match(chapter.source?.notes || '', /merged Sanskrit rows were split/i, `${file}: must retain repair provenance`);
    assert.match(
      chapter.source?.canonicalEdition || '',
      /Gita Press/i,
      `${file}: source.canonicalEdition must name the Gita Press edition`
    );
    assert.ok(
      (chapter.source?.canonicalEditionUrls?.length ?? 0) >= 1,
      `${file}: source.canonicalEditionUrls must point at the edition`
    );
    assert.ok(
      chapter.source?.canonicalEditionStatus?.trim(),
      `${file}: source.canonicalEditionStatus must say whether the page-level check is done`
    );
    assert.match(chapter.source?.canonicalEditionStatus || '', /Verified 2026-08-01/);
    const refUrls = chapter.source?.referenceUrls ?? [];
    assert.ok(
      refUrls.some((u) => /Valmiki_Ramayan_Dataset/.test(u)),
      `${file}: referenceUrls must pin the structured corpus`
    );
    const canonUrls = chapter.source?.canonicalEditionUrls ?? [];
    assert.ok(
      !refUrls.some((u) => canonUrls.includes(u)),
      `${file}: referenceUrls must not repeat a canonicalEdition (pending) URL (RULEBOOK §11.2)`
    );
    for (const verse of chapter.verses) {
      assert.match(
        verse.reference,
        new RegExp(`^${summary.chapter}\\.\\d+(?:\\.\\d+)?\\.\\d+$`),
        `${verse.id}: reference must cite its own kāṇḍa`
      );
      assert.ok(!references.has(verse.reference), `${verse.id}: duplicate canonical reference`);
      references.add(verse.reference);
      assert.equal(
        verse.lines.length,
        verse.linesEn.length,
        `${verse.id}: linesEn must be index-paired with lines (RULEBOOK §11.12)`
      );
      // RULEBOOK §11.6: unusable upstream rows ship blank (the loader falls back to the
      // other sourced meaning) — never site-navigation residue, placeholders or the Sanskrit.
      assert.ok(
        verse.meaningHi.trim() || verse.meaningEn.trim(),
        `${verse.id}: needs a meaning in at least one language`
      );
      if (!verse.meaningHi.trim()) blankHi[summary.chapter] = (blankHi[summary.chapter] ?? 0) + 1;
      if (!verse.meaningEn.trim()) blankEn[summary.chapter] = (blankEn[summary.chapter] ?? 0) + 1;
      assert.ok(
        !VALMIKI_SITE_CHROME.has(verse.meaningHi.replace(/[‌‍﻿]/g, '').trim()),
        `${verse.id}: meaningHi is website navigation text, not a meaning`
      );
      assert.ok(
        !/^(missing|in progress)$/i.test(verse.meaningEn.trim()),
        `${verse.id}: meaningEn is an upstream placeholder, not a meaning`
      );
      const bareHi = verse.meaningHi.replace(/[\s।॥|.0-9०-९]/gu, '');
      const bareSanskrit = verse.lines.join('').replace(/[\s।॥|.0-9०-९]/gu, '');
      assert.ok(
        !bareHi || (bareHi !== bareSanskrit && !(bareHi.length > 20 && bareSanskrit.includes(bareHi))),
        `${verse.id}: meaningHi repeats the Sanskrit instead of translating it`
      );
      assert.ok(
        !verse.lines.some((line) => /[^\u0900-\u097f\s।॥]/u.test(line)),
        `${verse.id}: Sanskrit lines must not contain headings, OCR characters, or citation artifacts`
      );
      assert.ok(
        !verse.linesEn.some((line) => /[ऀ-ॿ।॥0-9]/u.test(line)),
        `${verse.id}: linesEn must be clean IAST without Devanagari or citation markers`
      );
    }
    shipped += chapter.verses.length;
    shippedSargas += summary.sargaCount;
  }
  // Pinned with EXPECTED_BLANK_MEANINGS in scripts/build-valmiki-ramayan.py: the gap may
  // only shrink deliberately (when Gita Press text is captured), never grow silently.
  assert.deepEqual(blankHi, { 2: 6, 3: 24, 4: 19, 5: 10, 6: 9, 7: 12 }, 'blank Hindi meanings drifted');
  assert.deepEqual(blankEn, { 3: 3, 4: 2 }, 'blank English meanings drifted');
  assert.equal(shipped, 23289, 'complete verified corpus total must remain 23,289 verses');
  assert.equal(shippedSargas, 648, 'complete corpus must contain 648 sargas');
  assert.equal(entry.verseCount, shipped, 'library verseCount must equal shipped verses');
  assert.match(entry.sub, new RegExp(`${shipped}`), 'Hindi sub count must match shipped verses');
  assert.match(entry.subEn || '', new RegExp(`${shipped}`), 'English sub count must match');

  const dailySelection = readJson('valmiki-ramayan/daily-selection.json') as {
    id: string;
    reference: string;
  }[];
  assert.equal(dailySelection.length, 28, 'daily/search projection must retain 28 anchors');
  assert.equal(
    new Set(dailySelection.map((verse) => verse.reference)).size,
    dailySelection.length,
    'daily/search projection must not contain duplicate references'
  );
  for (const verse of dailySelection) {
    assert.ok(references.has(verse.reference), `${verse.id}: daily anchor must exist in full corpus`);
  }

  // A newly shipped section must be version-tagged, or NewContentContext seeds it
  // as already-known for upgraders and the NEW badge never fires (review finding #2).
  assert.ok(
    !!entry.addedInVersion && /^\d+\.\d+/.test(entry.addedInVersion),
    'valmiki-ramayan must set addedInVersion so it debuts as NEW for upgraders'
  );

  // The in-reader AddToRoutine button passes the current kāṇḍa; the routine sheet
  // only shows its Whole/kāṇḍa selector when the source is registered as chaptered
  // (AddToRoutineSheet gates on chaptersForSource(...).length) — review finding #1.
  assert.ok(
    isChapteredSource('valmiki-ramayan'),
    'valmiki-ramayan must be registered in routine/chapters.ts (routine kāṇḍa selector)'
  );
  assert.equal(
    chaptersForSource('valmiki-ramayan').length,
    manifest.length,
    'routine chapter registry must expose all 7 valmiki-ramayan kāṇḍas'
  );
}

// Every library entry must carry an English count-detail string that is free of
// Devanagari, so the card subtitle matches the selected language. Guards the
// regression where English-selected cards still showed the Hindi `sub`.
for (const entry of library) {
  assert.ok(
    typeof entry.subEn === 'string' && entry.subEn.trim() !== '',
    `${entry.id}: subEn must be a non-empty string`
  );
  assert.doesNotMatch(
    entry.subEn,
    /[ऀ-ॿ]/,
    `${entry.id}: subEn should not contain Devanagari, got: "${entry.subEn}"`
  );
}

const durgaStotramManifest = readJson('durga-stotram/chapters-manifest.json');
for (const chapter of durgaStotramManifest) {
  assert.doesNotMatch(chapter.titleHi, /चयनित/, `Durga Stotram chapter ${chapter.chapter} titleHi should not say चयनित`);
  assert.doesNotMatch(chapter.titleEn, /selected/i, `Durga Stotram chapter ${chapter.chapter} titleEn should not say selected`);
}

// Krishna Stotram must include the Krishna Pranama mantra ('Krishnaya Vasudevaya')
// added next to Krishnashtakam.
const krishnaStotramManifest = readJson('krishna-stotram/chapters-manifest.json');
const krishnaPranama = krishnaStotramManifest.find((c: any) => c.titleEn === 'Krishna Pranama Mantra');
assert.ok(krishnaPranama, 'krishna-stotram should list the Krishna Pranama Mantra chapter');
assert.equal(krishnaPranama.titleHi, 'कृष्ण प्रणाम मन्त्र');
const krishnaPranamaCh = readJson('krishna-stotram/chapter-02.json');
const krishnaPranamaText = krishnaPranamaCh.verses.flatMap((v: any) => v.sanskrit).join(' ');
assert.match(krishnaPranamaText, /कृष्णाय वासुदेवाय हरये परमात्मने/, 'Krishna Pranama should contain the opening line');
assert.match(krishnaPranamaText, /गोविन्दाय नमो नमः/, 'Krishna Pranama should contain the closing line');
for (const v of krishnaPranamaCh.verses) {
  assert.ok(v.meaningHi.trim() && v.meaningEn.trim(), `krishna-stotram ch2 ${v.id} must be bilingual`);
}

const mahishasuraMardini = readJson('durga-stotram/chapter-02.json');
const mahishasuraBody = mahishasuraMardini.verses.filter((v: any) => v.number > 0);
assert.equal(mahishasuraMardini.verseCount, 22, 'Mahishasura Mardini should include intro + 21 verses');
assert.equal(mahishasuraBody.length, 21, 'Mahishasura Mardini should have 21 body verses');
assert.doesNotMatch(
  JSON.stringify(mahishasuraMardini),
  /Adi Shankar|Shankaracharya|शंकराचार्य/i,
  'Mahishasura Mardini should not carry unsupported Adi Shankaracharya attribution'
);
assert.ok(
  mahishasuraMardini.source.referenceUrls.some((url: string) => url.includes('sanskritdocuments.org/doc_devii/mahisha')),
  'Mahishasura Mardini should cite SanskritDocuments source'
);
assert.ok(
  mahishasuraMardini.source.referenceUrls.some((url: string) => url.includes('vignanam.org/veda/sree-mahishaasura-mardini')),
  'Mahishasura Mardini should cite Vaidika Vignanam source'
);
for (const v of mahishasuraBody) {
  assert.equal(v.sanskrit.length, 4, `Mahishasura Mardini verse ${v.number} should be a complete 4-line verse`);
  assert.ok(
    v.sanskrit[3].includes('जय जय हे महिषासुरमर्दिनि'),
    `Mahishasura Mardini verse ${v.number} should end with canonical refrain`
  );
}

for (const v of aartiKunjBihari.verses) {
  for (const line of v.linesEn || []) {
    assert.match(line, /^[A-Z]/, `Aarti Kunj Bihari roman line should preserve display capitalization: "${line}"`);
    assert.doesNotMatch(line, /\|$/, `Aarti Kunj Bihari roman line should use display punctuation, not generated pipe: "${line}"`);
  }
}

// ─── 12. Gita speaker prefixes are not glued to verse text ──────────────────

for (let ch = 1; ch <= 18; ch++) {
  const chStr = String(ch).padStart(2, '0');
  const data = readJson(`gita/chapter-${chStr}.json`);
  for (const v of data.verses) {
    for (const line of (v.sanskrit || [])) {
      assert.ok(
        !/उवाच[^\s।॥]/u.test(line),
        `Gita ${ch}.${v.number} speaker prefix should be separated from verse text: "${line}"`
      );
    }
  }
}

// ─── 13. Sundarkand punctuation does not contain triple daṇḍa ───────────────

for (let ch = 1; ch <= 16; ch++) {
  const chStr = String(ch).padStart(2, '0');
  const data = readJson(`sundarkand/chapter-${chStr}.json`);
  for (const v of data.verses) {
    for (const line of (v.lines || [])) {
      assert.ok(!line.includes('॥।'), `Sundarkand ${v.id} has extra danda: "${line}"`);
    }
  }
}

// ─── 13a. A verse label's number is the verse's own closing ॥N॥ ──────────────
// The reader shows the label above text that ends in ॥N॥; when the two
// disagree the reader contradicts itself (Sundarkand showed "दोहा · २०" over
// ॥21॥ from the sortha at 12 onward and ended at "दोहा · ६२" of a 60-dohā
// kāṇḍa). A chaupāī label `G·k` must end ॥k॥; any other label ॥N॥.

{
  const DEV_DIGITS = '०१२३४५६७८९';
  const toInt = (s: string) => Number([...s].map((c) => { const i = DEV_DIGITS.indexOf(c); return i < 0 ? c : String(i); }).join(''));
  const closing = /॥\s*([0-9०-९]+)\s*[कख]?\s*॥\s*$/;
  const labelNum = /([0-9०-९]+)(?:\s*[·.]\s*([0-9०-९]+))?/;
  type Labelled = { id?: string; labelHi: string; lines: unknown[] };
  const walk = (o: unknown, out: Labelled[]) => {
    if (Array.isArray(o)) { o.forEach((x) => walk(x, out)); return; }
    if (!o || typeof o !== 'object') return;
    const r = o as Record<string, unknown>;
    if (typeof r.labelHi === 'string' && Array.isArray(r.lines)) out.push(r as Labelled);
    Object.values(r).forEach((x) => walk(x, out));
  };
  const mismatches: string[] = [];
  const scan = (dirRel: string) => {
    for (const e of readdirSync(join(DATA, dirRel), { withFileTypes: true })) {
      const rel = dirRel ? `${dirRel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (e.name !== '__tests__') scan(rel); continue; }
      if (!e.name.endsWith('.json')) continue;
      const found: Labelled[] = [];
      walk(readJson(rel), found);
      for (const v of found) {
        const last = v.lines.filter((l): l is string => typeof l === 'string' && l.trim() !== '').at(-1);
        const end = last?.trim().match(closing);
        const lab = v.labelHi.match(labelNum);
        if (!end || !lab) continue;
        const expected = toInt(lab[2] ?? lab[1]);
        if (expected !== toInt(end[1])) mismatches.push(`${rel} ${v.id}: "${v.labelHi}" over ॥${end[1]}॥`);
      }
    }
  };
  scan('');
  assert.deepEqual(mismatches, [], `verse labels disagree with their ॥N॥:\n${mismatches.join('\n')}`);

  // Sundarkand is Gita Press dohā 1–60 (sortha at 12; क/ख at 39, 49, 56),
  // and every chaupāī group counts 1..n into the dohā it closes on.
  const sk = Array.from({ length: 16 }, (_, i) => readJson(`sundarkand/chapter-${String(i + 1).padStart(2, '0')}.json`).verses)
    .flat()
    .filter((v: { id: string; section: string }) => !v.id.startsWith('kishkindha-') && v.section !== 'shloka');
  const closers = sk.filter((v: { section: string }) => v.section === 'doha' || v.section === 'sortha');
  assert.deepEqual([...new Set(closers.map((v: { stanza: number }) => v.stanza))], Array.from({ length: 60 }, (_, i) => i + 1));
  assert.deepEqual(
    closers.filter((v: { subSuffix: string | null }) => v.subSuffix).map((v: { stanza: number; subSuffix: string }) => `${v.stanza}${v.subSuffix}`),
    ['39क', '39ख', '49क', '49ख', '56क', '56ख']
  );
  const groups = new Map<number, number[]>();
  for (const v of sk.filter((x: { section: string }) => x.section === 'chaupai')) {
    groups.set(v.stanza, [...(groups.get(v.stanza) ?? []), v.numInSection]);
  }
  for (const [g, nums] of groups) {
    assert.deepEqual(nums, nums.map((_, i) => i + 1), `Sundarkand chaupāī group ${g} is not 1..n: ${nums.join(',')}`);
  }
  // §11.12: the romanization carries no verse number (the क/ख dohās shipped ".39(ka)").
  for (let ch = 1; ch <= 16; ch++) {
    for (const v of readJson(`sundarkand/chapter-${String(ch).padStart(2, '0')}.json`).verses) {
      for (const line of v.linesEn as string[]) assert.ok(!/[0-9]/.test(line), `Sundarkand ${v.id} romanization has a number: "${line}"`);
    }
  }
}

// ─── 14. Content JSON declares source provenance ────────────────────────────

function collectJsonFiles(dirRel = ''): string[] {
  const dir = join(DATA, dirRel);
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const rel = dirRel ? `${dirRel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      // `kidsStories` holds retold picture-book narratives (design.md §76), not
      // verse-level scripture — each carries a prose `sourceNote` rather than the
      // structured `source.referenceUrls` this §14 provenance rule checks for.
      // `comicBooks` is the same kind of retelling: its provenance is `baseText`
      // + `sourceCoverage` (sargas), held by comics.jest.test.ts.
      if (entry.name !== '__tests__' && entry.name !== 'kidsStories' && entry.name !== 'comicBooks') {
        files.push(...collectJsonFiles(rel));
      }
    } else if (
      entry.name.endsWith('.json') &&
      entry.name !== 'chapters-manifest.json' &&
      // Generated CDN asset manifests (stem → content hash) carry no editorial
      // `source` — the heavy art/audio they point to is served from R2, not here.
      entry.name !== 'audioAssetManifest.json' &&
      entry.name !== 'japamAudioAssetManifest.json' &&
      entry.name !== 'kidsStoryAssetManifest.json' &&
      entry.name !== 'comicAssetManifest.json' &&
      entry.name !== 'ayodhyaComicAssetManifest.json' &&
      entry.name !== 'backgroundAssetManifest.json' &&
      entry.name !== 'readerIllustrationManifest.json' &&
      // Supplemental teaching artwork is an upload-gated hash map. Its source
      // ledger and byte budgets are verified by prepare-sanatan-learning.mjs.
      rel !== 'sanatan-parichay/lessonArtManifest.json' &&
      // Art aliases are semantic asset mappings, not scripture. Their manifest
      // coverage and approved bytes are checked by readerIllustrationAsset tests.
      entry.name !== 'readerIllustrationAliases.json' &&
      // Vidhi artwork delivery/review metadata contains hashes and file paths,
      // not scripture. vidhiVisuals.test.ts checks every selected image's bytes,
      // mapping and exact instruction/art review; keep these exclusions root-only.
      rel !== 'vidhiArtworkManifest.json' &&
      rel !== 'vidhiArtworkSources.json' &&
      // Daily Bhakti share masters on R2 (stem → hash/size); their reviewed
      // provenance is assets/devotional-share/manifest.json, checked by devotionalShareArt tests.
      rel !== 'devotionalShareManifest.json' &&
      // Suvichar is a published artwork hash map, not a scripture corpus.
      rel !== 'suvicharManifest.json' &&
      // Generated portrait delivery hashes, not scripture. suvichar.jest.test
      // verifies the exact manifest, source/master hashes and R2 registration.
      rel !== 'suvicharPortraitManifest.json' &&
      // Parshuram activation contains only verified artwork hashes, not scripture.
      rel !== 'parshuramPublication.json' &&
      // Text-free festival art hashes, not scripture. OccasionYearCards checks
      // the complete source ledger, SHA-256 and catalog subject coverage.
      rel !== 'festivalHeroManifest.json' &&
      rel !== 'valmiki-ramayan/daily-selection.json' &&
      // Śrīmad Bhāgavatam readings are a curated selection of canonical verses;
      // each reading's provenance is the exact canto/chapter/verse recorded in
      // bhagavatam/chapters-manifest.json, not a per-file `source` block (same
      // shape as valmiki-ramayan/daily-selection.json above).
      !rel.startsWith('bhagavatam/')
    ) {
      files.push(rel);
    }
  }
  return files;
}

// RULEBOOK §11.1 maintainer-attested exception: texts the maintainer accepted on
// one supplied source because the second could not be reached. Each must keep an
// honest pending block (no unread page in referenceUrls). This list may only
// shrink: once a file is collated against two sources, remove it here.
const MAINTAINER_ATTESTED_SINGLE_SOURCE = new Set([
  'aarti/jay-adhya-shakti.json',
  'aarti/khatu-shyam-aarti.json',
  'khatu-shyam-chalisa/khatu-shyam-chalisa.json',
  // Explicit owner approval, 2026-12-06; remove after independent collation.
  'bhajan/jai-bhola-bhandari.json',
]);

for (const file of collectJsonFiles()) {
  const data = readJson(file);
  if (file === 'bhagavat-saptah/days.json') {
    assert.equal(data.length, 7);
    for (const day of data) assert.equal(day.count, readJson(`bhagavat-saptah/day-${day.day}.json`).length);
    continue;
  }
  // The Saptah is editorial narration. Its provenance is attached to each
  // individual prasang and quotation rather than to the day as a whole.
  if (/^bhagavat-saptah\/day-[1-7]\.json$/.test(file)) {
    for (const story of data) {
      assert.match(story.sourcePath, /^\d+\/\d+$/);
      assert.ok(story.rangeHi && story.blocks.length);
      for (const block of story.blocks) {
        if (block.kind !== 'shloka') continue;
        assert.match(block.ref, /^\d+\.\d+\.\d+$/);
        const [canto, chapter, verse] = block.ref.split('.');
        const [sourceCanto, sourceChapter, range] = block.path.split('/');
        assert.deepEqual([sourceCanto, sourceChapter], [canto, chapter]);
        const [first, last = first] = range.split('-').map(Number);
        assert.ok(Number(verse) >= first && Number(verse) <= last);
        assert.equal(block.hi.length, block.en.length);
      }
    }
    continue;
  }
  assert.ok(data.source, `${file} should declare source provenance`);
  // This exact collection is original prose, not scripture requiring collation.
  // Require honest authorship rather than inventing two external source URLs.
  // Sanatan lessons are authored introductions, not a new liturgical corpus.
  // Validate their cited-source graph instead of treating prose as collated scripture.
  if (file === 'sanatan-parichay/content.json') {
    assert.equal(data.source.kind, 'app-written-editorial-introductions');
    assert.match(data.source.baseText, /not a scripture collection/i);
    assert.match(data.source.approvedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(data.source.approval.trim());
    assert.deepEqual(data.source.referenceUrls, []);
    assert.equal(data.topics.length, 13);
    for (const topic of data.topics) {
      assert.equal(topic.pages.length, 3);
      assert.ok(topic.refs.length > 0);
      for (const ref of topic.refs) assert.ok(data.sources[ref]?.edition && data.sources[ref]?.location);
    }
    assert.ok(!/https?:\/\//.test(JSON.stringify(data)), 'research URLs do not ship in lesson content');
    continue;
  }
  if (file === 'suvichar-content/originals.json') {
    assert.equal(data.source.kind, 'app-written-original-reflections');
    assert.match(data.source.baseText, /not a scripture collection/i);
    assert.match(data.source.approvedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(data.source.approval.trim());
    assert.deepEqual(data.source.referenceUrls, []);
    assert.equal(data.entries.length, 92);
    assert.ok(data.entries.every((entry: { sourceId: string }) => entry.sourceId === 'vedansh-original'));
    continue;
  }
  if (MAINTAINER_ATTESTED_SINGLE_SOURCE.has(file)) {
    assert.ok(
      data.source.maintainerAttestation?.trim(),
      `${file}: a single-source exception needs source.maintainerAttestation`
    );
    assert.match(
      data.source.canonicalEditionStatus ?? '',
      /^Pending/,
      `${file}: a single-source exception must keep a Pending canonicalEditionStatus`
    );
    assert.ok(
      (data.source.canonicalEditionUrls?.length ?? 0) >= 2,
      `${file}: a single-source exception must name the pages still to collate`
    );
    assert.ok(
      (data.source.referenceUrls?.length ?? 0) < 2,
      `${file} now cites 2 referenceUrls; remove it from MAINTAINER_ATTESTED_SINGLE_SOURCE`
    );
    continue;
  }
  assert.ok(
    Array.isArray(data.source.referenceUrls) && data.source.referenceUrls.length >= 2,
    `${file} should declare at least 2 source referenceUrls`
  );
}

// ─── 15. Chalisa/Aarti meanings are real translations, not placeholders ──────
// Guards the #98 fix. Two distinct placeholder shapes had shipped:
//   • Chalisas cloned a label-echoing boilerplate onto every verse, e.g.
//     "Chaupai · 1 praises Lord Shiva's glory and grace. The devotee asks for
//     refuge, wisdom, and relief from distress." (same sentence, only N varies).
//   • An aarti repeated one generic gloss across most verses (few unique values).
// The combined guard below caught every pre-#98 file and passes all six now.
const LABEL_ECHO_PLACEHOLDER = /^(Doha|Chaupai|Verse|Stanza)\s*·?\s*\d+\s+praises\b/i;
const BOILERPLATE_GLOSS = /glory and grace\. The devotee asks for/i;
for (const file of [
  'shiv-chalisa/shiv-chalisa.json',
  'ganesh-chalisa/ganesh-chalisa.json',
  'durga-chalisa/durga-chalisa.json',
  'gayatri-chalisa/gayatri-chalisa.json',
  'ram-chalisa/ram-chalisa.json',
  'krishna-chalisa/krishna-chalisa.json',
  'vishnu-chalisa/vishnu-chalisa.json',
  'saraswati-chalisa/saraswati-chalisa.json',
  'khatu-shyam-chalisa/khatu-shyam-chalisa.json',
  'lakshmi-chalisa/lakshmi-chalisa.json',
  'surya-chalisa/surya-chalisa.json',
  'vaishno-devi-chalisa/vaishno-devi-chalisa.json',
  'shani-chalisa/shani-chalisa.json',
  'santoshi-mata-chalisa/santoshi-mata-chalisa.json',
  'kali-chalisa/kali-chalisa.json',
  'aarti/om-jai-shiv-omkara.json',
  'aarti/jai-ambe-gauri.json',
  'aarti/jai-ganesh-deva.json',
  'aarti/gayatri-aarti.json',
  'aarti/khatu-shyam-aarti.json',
  'aarti/om-jai-lakshmi-mata.json',
  'aarti/shani-aarti.json',
  'aarti/dattatreya-aarti.json',
]) {
  const meaningsEn: string[] = readJson(file)
    .verses.map((v: any) => v.meaningEn)
    .filter(Boolean);
  assert.ok(meaningsEn.length > 0, `${file} should provide per-verse English meanings`);

  for (const m of meaningsEn) {
    assert.doesNotMatch(
      m,
      LABEL_ECHO_PLACEHOLDER,
      `${file}: meaningEn echoes the verse label instead of translating it: "${m}"`
    );
    assert.doesNotMatch(
      m,
      BOILERPLATE_GLOSS,
      `${file}: meaningEn is the #98 placeholder boilerplate, not a real translation: "${m}"`
    );
  }

  // Real per-verse translations are overwhelmingly distinct; a cloned template
  // collapses to a handful of unique strings. Require ≥90% unique.
  const uniqueEn = new Set(meaningsEn);
  assert.ok(
    uniqueEn.size >= Math.ceil(meaningsEn.length * 0.9),
    `${file}: meaningEn should be per-verse translations, not a repeated template (${uniqueEn.size} unique of ${meaningsEn.length})`
  );
}

// ─── 16. Verified native gu/kn meaning sections stay complete ───────────────
// Native Gujarati/Kannada meanings are shipped only after source verification.
// Once a section is marked verified, every meaning row must carry both native
// fields and a matching fusion provenance artifact. Incomplete sections are not
// listed here so they continue to use the runtime transliteration fallback.
for (const section of VERIFIED_NATIVE_MEANING_SECTIONS) {
  const fusionPath = join(TRANSLATIONS, section.fusionFile);
  assert.ok(existsSync(fusionPath), `${section.id} should have ${section.fusionFile}`);

  const fusion = readTranslationJson(section.fusionFile);
  assert.equal(fusion.section, section.id, `${section.fusionFile} should identify ${section.id}`);
  assert.ok(fusion.source_verification, `${section.fusionFile} should record source_verification`);
  assert.ok(
    Array.isArray(fusion.source_verification.gu_sources) &&
      fusion.source_verification.gu_sources.length >= 2,
    `${section.fusionFile} should cite at least 2 Gujarati verification sources`
  );
  assert.ok(
    Array.isArray(fusion.source_verification.kn_sources) &&
      fusion.source_verification.kn_sources.length >= 2,
    `${section.fusionFile} should cite at least 2 Kannada verification sources`
  );
  assert.ok(
    typeof fusion.source_verification.result === 'string' &&
      fusion.source_verification.result.includes('/'),
    `${section.fusionFile} should summarize verified row counts`
  );

  let checkedRows = 0;
  for (const file of section.dataFiles) {
    const data = readJson(file);
    const rows = (data.verses || data.mantras || []).filter(
      (row: any) => row.meaningHi || row.meaningEn
    );
    assert.ok(rows.length > 0, `${file} should have meaning rows`);

    for (const row of rows) {
      const label = `${file} ${row.id || row.number || row.nameEn}`;
      assert.ok(row.meaningGu?.trim(), `${label} should carry verified meaningGu`);
      assert.ok(row.meaningKn?.trim(), `${label} should carry verified meaningKn`);
      checkedRows += 1;
    }
  }
  assert.ok(checkedRows > 0, `${section.id} should check at least one native meaning row`);
}

// ─── 17. japam per-mantra source URLs roll up into the top-level source ──────
const japamSourceUrls = new Set(japam.source.referenceUrls);
for (const mantra of japam.mantras) {
  for (const url of mantra.source?.referenceUrls ?? []) {
    assert.ok(
      japamSourceUrls.has(url),
      `japam/japam.json top-level source should include ${mantra.id} reference ${url}`
    );
  }
}

// ─── 18. PRD-A: Kavacham category is ACTIVE with source-verified content ─────
// The Kavacham textual form (PRD-A Content Breadth Engine) flipped `coming` →
// `active` when the first source-verified text (Rama Raksha Stotra, 38 shlokas,
// cross-verified from ≥2 authorities) shipped. Guard that it stays active and
// carries ≥1 active entry (so it never silently regresses to an empty tile).
const kavacham = categories.find((c) => c.id === 'kavacham');
assert.ok(kavacham, 'kavacham category should be registered in categories.ts');
assert.equal(
  kavacham!.status,
  'active',
  'kavacham is active now that source-verified Kavacham content has shipped (PRD-A)'
);
const activeKavacham = library.filter((e) => e.category === 'kavacham' && e.status === 'active');
assert.ok(
  activeKavacham.length >= 1,
  'kavacham category is active, so it must have ≥1 active library entry'
);

// ─── 19. PRD-B: intent discovery metadata is complete and source-cited ─────
const activeLibraryIds = new Set(
  library.filter((e) => e.status === 'active' && !e.hidden).map((e) => e.id)
);
const purposeIds = new Set(purposes.map((p) => p.id));
assert.ok(purposes.length >= 12, 'PRD-B should ship a meaningful purpose taxonomy');

for (const purpose of purposes) {
  assert.ok(purpose.nameHi.trim(), `${purpose.id}: nameHi should be present`);
  assert.ok(purpose.nameEn.trim(), `${purpose.id}: nameEn should be present`);
  assert.ok(purpose.iconKey.trim(), `${purpose.id}: iconKey should be present`);
  assert.match(
    purpose.iconKey,
    /^purpose-/,
    `${purpose.id}: iconKey should use a purpose-specific glyph`
  );
  assert.ok(
    textsForPurpose(purpose.id).length >= 1,
    `${purpose.id}: every shipped purpose must have at least one active text`
  );
}

for (const [textId, meta] of Object.entries(discoveryMeta)) {
  assert.ok(activeLibraryIds.has(textId), `${textId}: discoveryMeta key must be an active library id`);
  assert.ok(meta.source?.trim(), `${textId}: discovery associations must carry a source line`);
  for (const purposeId of meta.purposes ?? []) {
    assert.ok(purposeIds.has(purposeId), `${textId}: unknown purpose ${purposeId}`);
  }
  for (const day of meta.bestDays ?? []) {
    assert.ok(Number.isInteger(day) && day >= 0 && day <= 6, `${textId}: invalid bestDays value ${day}`);
  }
  for (const festivalId of meta.bestFestivals ?? []) {
    assert.ok(getRuleById(festivalId), `${textId}: unknown bestFestivals id ${festivalId}`);
  }
}

// Tuesday recommendation should surface Hanuman content through the existing
// vaar deity map, without a new date engine.
const tuesday = new Date(2026, 6, 14);
const tuesdayIds = getTodayRecommendationsForDate(tuesday).map((entry) => entry.id);
assert.ok(tuesdayIds.includes('hanuman-chalisa'), 'Tuesday recommendations should include Hanuman Chalisa');

for (const [deityId, essay] of Object.entries(deityEssays)) {
  assert.ok(deities.some((d) => d.id === deityId), `${deityId}: deity essay key must be a valid deity`);
  assert.ok(essay.titleHi.trim() && essay.titleEn.trim(), `${deityId}: essay titles should be present`);
  assert.ok(essay.bodyHi.trim() && essay.bodyEn.trim(), `${deityId}: essay bodies should be present`);
  assert.ok(essay.source.trim(), `${deityId}: deity essay should carry a source line`);
}

// ─── 20. Card thumbs are ONE Devanagari akshara ──────────────────────────────
// RULEBOOK §1 row 5: `thumb` is a single glyph. Mixed one- and two-akshara
// thumbs render at visibly different widths inside the same card row (the
// "FOR TODAY" strip showed ग and गण side by side for two Ganesh texts), so
// every thumb must be exactly one orthographic syllable: an independent vowel,
// ॐ, or one consonant cluster (conjuncts via virama allowed) with at most one
// matra, plus an optional candrabindu/anusvara/visarga. A hand-rolled regex,
// not Intl.Segmenter — Indic grapheme clustering changed in ICU (Unicode
// 15.1 GB9c), so the segmenter splits conjuncts like ज्यो on older runtimes.
// \u-escaped (not Devanagari literals): nukta consonants like क़ decompose to
// base + U+093C in source, which silently corrupts character-class ranges.
// U+0950 ॐ · U+0904-14/0960-61/0972-77 independent vowels · U+0915-39/0958-5F/
// 0978-7F consonants · U+093C nukta · U+094D virama · U+093A-4C/0962-63 matras
// · U+0900-03 candrabindu/anusvara/visarga.
const SINGLE_AKSHARA =
  /^(?:\u0950|[\u0904-\u0914\u0960\u0961\u0972-\u0977]|(?:[\u0915-\u0939\u0958-\u095F\u0978-\u097F]\u093C?\u094D)*[\u0915-\u0939\u0958-\u095F\u0978-\u097F]\u093C?[\u093A-\u094C\u0962\u0963]?)[\u0900-\u0903]?$/u;
const allThumbs: Array<[string, string, string]> = [
  ...library.map((e): [string, string, string] => ['library', e.id, e.thumb]),
  ...japamMantras.map((m): [string, string, string] => ['japam', m.id, m.thumb]),
  ...AUDIO_TRACKS.map((t): [string, string, string] => ['audio', t.id, t.thumb]),
  ...SADHANA_PROGRAMS.map((p): [string, string, string] => ['sadhana', p.id, p.thumb]),
];
for (const [source, id, thumb] of allThumbs) {
  assert.ok(
    SINGLE_AKSHARA.test(thumb),
    `${source}/${id}: thumb ${JSON.stringify(thumb)} must be a single Devanagari akshara (RULEBOOK §1 row 5)`
  );
}

// ─── Done ────────────────────────────────────────────────────────────────────

console.log('All content correctness tests passed');

// A2: maintainer-selected complete Sri Mandir edition; never a composite.
{
  const data = readJson('vaishno-devi-chalisa/vaishno-devi-chalisa.json');
  const entry = library.find(e => e.id === 'vaishno-devi-chalisa');
  assert.ok(entry);
  assert.deepEqual(entry.deities, ['durga']);
  assert.equal(entry.addedInVersion, '1.5.7');
  assert.equal(entry.status, 'active');
  assert.equal(entry.verseCount, 42);
  assert.deepEqual(data.counts, { openingDohas: 1, chaupais: 40, closingDohas: 1, totalVerses: 42 });
  const verses: { id: string; type: string; section: string; number: number; lines: string[]; linesEn: string[]; meaningHi: string; meaningEn: string }[] = data.verses;
  assert.equal(verses.length, 42);
  assert.deepEqual(verses.filter(v => v.section === 'body').map(v => v.number), Array.from({ length: 40 }, (_, i) => i + 1));
  assert.equal(new Set(verses.map(v => v.id)).size, 42);
  assert.equal(createHash('sha256').update(verses.map(v => v.lines.join(' ')).join('\n')).digest('hex'), '201a31b871b2f81d2dce2906c198010a75f9f6f4f244c68b1ab336d2292c51ce');
  assert.ok(verses[8].lines.join(' ').includes('पोषण'));
  assert.ok(verses[32].lines.join(' ').includes('बर्वत'));
  assert.ok(verses[39].lines.join(' ').includes('आश्विन चैत्र'));
  assert.ok(verses[40].lines.join(' ').includes('शर्मा'));
  assert.ok(data.source.editionDecision.includes('Prashant'));
  assert.equal(data.source.referenceUrls.length, 4);
  assert.ok(verses.every(v => v.lines.length === v.linesEn.length && v.meaningHi.trim() && v.meaningEn.trim()));
}

// A1: complete chosen Drik edition, with the Vimal closing (not a composite).
{
  const data = readJson('shani-chalisa/shani-chalisa.json');
  const entry = library.find(e => e.id === 'shani-chalisa');
  assert.ok(entry);
  assert.deepEqual(entry.deities, ['shani']);
  assert.equal(entry.addedInVersion, '1.5.7');
  assert.equal(entry.status, 'active');
  assert.equal(entry.verseCount, 43);
  assert.deepEqual(data.counts, { openingDohas: 2, chaupais: 40, closingDohas: 1, totalVerses: 43 });
  const verses: { id: string; section: string; number: number; lines: string[]; linesEn: string[]; meaningHi: string; meaningEn: string }[] = data.verses;
  assert.equal(verses.length, 43);
  assert.deepEqual(verses.filter(v => v.section === 'body').map(v => v.number), Array.from({ length: 40 }, (_, i) => i + 1));
  assert.equal(new Set(verses.map(v => v.id)).size, 43);
  assert.equal(createHash('sha256').update(verses.map(v => v.lines.join(' ')).join('\n')).digest('hex'), '882ba37b12d70349b60dbaafa3d87b60e95ab22b3560619e6c86909e96ffd4e7');
  assert.ok(verses[2].lines[0].includes('जयति जयति शनिदेव दयाला'));
  assert.ok(verses[34].lines[1].includes('चाँजी'));
  assert.ok(verses[42].lines[0].includes('विमल'));
  assert.ok(!verses.some(v => v.lines.join(' ').includes('ललिता')));
  assert.ok(data.source.editionDecision.includes('Prashant'));
  assert.ok(data.source.referenceUrls.length >= 3);
  assert.ok(verses.every(v => v.lines.length === v.linesEn.length && v.meaningHi.trim() && v.meaningEn.trim()));
}

// A3: maintainer-selected complete Drik Panchang edition; never a composite.
{
  const data = readJson('santoshi-mata-chalisa/santoshi-mata-chalisa.json');
  const entry = library.find(e => e.id === 'santoshi-mata-chalisa');
  assert.ok(entry);
  assert.deepEqual(entry.deities, ['durga']);
  assert.equal(entry.addedInVersion, '1.5.7');
  assert.equal(entry.status, 'active');
  assert.equal(entry.verseCount, 42);
  assert.deepEqual(data.counts, { openingDohas: 1, chaupais: 40, closingDohas: 1, totalVerses: 42 });
  const verses: { id: string; type: string; section: string; number: number; lines: string[]; linesEn: string[]; meaningHi: string; meaningEn: string }[] = data.verses;
  assert.equal(verses.length, 42);
  assert.deepEqual(verses.filter(v => v.section === 'body').map(v => v.number), Array.from({ length: 40 }, (_, i) => i + 1));
  assert.equal(new Set(verses.map(v => v.id)).size, 42);
  assert.equal(createHash('sha256').update(verses.map(v => v.lines.join(' ')).join('\n')).digest('hex'), '99e9fa421fbe8891cacefd956c4a9a2e93fd47e80678e09fe6239ca5eb7115aa');
  assert.ok(verses[34].lines[0].startsWith('सात शुक्र'));
  assert.ok(data.source.variants.includes('सोलह शुक्र'));
  assert.ok(data.source.editionDecision.includes('Prashant'));
  assert.equal(data.source.referenceUrls.length, 2);
  assert.ok(verses.every(v => v.lines.length === v.linesEn.length && v.meaningHi.trim() && v.meaningEn.trim()));
}

// A4 preserves the entire requested Kali composition, including all 54 body couplets.
{
  const data = readJson('kali-chalisa/kali-chalisa.json');
  const entry = library.find(e => e.id === 'kali-chalisa');
  assert.ok(entry);
  assert.deepEqual(entry.deities, ['kali']);
  assert.equal(entry.addedInVersion, '1.5.7');
  assert.equal(entry.status, 'active');
  assert.equal(entry.verseCount, 57);
  assert.deepEqual(data.counts, { openingDohas: 2, chaupais: 54, closingDohas: 1, totalVerses: 57 });
  const verses: { id: string; section: string; number: number; lines: string[]; linesEn: string[]; meaningHi: string; meaningEn: string }[] = data.verses;
  assert.equal(verses.length, 57);
  assert.equal(new Set(verses.map(v => v.id)).size, 57);
  assert.deepEqual(verses.filter(v => v.section === 'body').map(v => v.number), Array.from({ length: 54 }, (_, i) => i + 1));
  assert.equal(createHash('sha256').update(verses.map(v => v.lines.join(' ')).join('\n')).digest('hex'), '36bc77cb73d3004083677b257d1e59c378cde39b418aa2d863554f170db6a6cc');
  assert.ok(verses[0].lines[0].startsWith('जय काली जगदम्ब जय'));
  assert.ok(verses[55].lines[0].startsWith('पाठ करै चालीसा जोई'));
  assert.ok(verses[56].lines[0].startsWith('जय तारा, जय दक्षिणा'));
  assert.equal(data.source.referenceUrls.length, 2);
  assert.ok(data.source.variants.includes('सहस्त्राक्षि'));
  assert.ok(verses.every(v => v.lines.length === v.linesEn.length && v.meaningHi.trim() && v.meaningEn.trim()));
}

// A5 pins the complete Radha edition, including the separately preserved body 8-9.
{
  const data = readJson('radha-chalisa/radha-chalisa.json');
  const entry = library.find(e => e.id === 'radha-chalisa');
  assert.ok(entry);
  assert.deepEqual(entry.deities, ['radha']);
  assert.equal(entry.addedInVersion, '1.5.7');
  assert.equal(entry.status, 'active');
  assert.equal(entry.verseCount, 43);
  assert.deepEqual(data.counts, { openingDohas: 2, chaupais: 40, closingDohas: 1, totalVerses: 43 });
  const verses: { id: string; section: string; number: number; lines: string[]; linesEn: string[]; meaningHi: string; meaningEn: string }[] = data.verses;
  assert.equal(verses.length, 43);
  assert.equal(new Set(verses.map(v => v.id)).size, 43);
  assert.deepEqual(verses.filter(v => v.section === 'body').map(v => v.number), Array.from({ length: 40 }, (_, i) => i + 1));
  assert.equal(createHash('sha256').update(verses.map(v => v.lines.join(' ')).join('\n')).digest('hex'), '52fefe451670192d7aa7ae27dd4a480c29bdc2afed75bffde5e8c9e68daf5690');
  assert.ok(verses[0].lines[0].startsWith('श्री राधे वृषभानुजा'));
  assert.ok(verses[10].lines[0].startsWith('प्रेम स्वरूपिणि'));
  assert.ok(verses[42].lines[0].startsWith('श्रीराधा सर्वेश्वरी'));
  assert.equal(data.source.referenceUrls.length, 3);
  assert.ok(data.source.variants.includes('धनश्याम'));
  assert.ok(verses.every(v => v.lines.length === v.linesEn.length && v.meaningHi.trim() && v.meaningEn.trim()));
}
