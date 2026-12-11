import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getObservanceCatalog,
  KATHA_CATALOG,
  OBSERVANCE_RULES,
} from '../festivals';
import {
  getObservancesForDate,
  resolveObservancesForYearLive,
  searchObservances,
} from '../festivalEngine';
import {
  getKathaContent,
  KATHA_CONTENT,
} from '../kathaContent';

function idsFor(date: Date): string[] {
  return getObservancesForDate(date, 'purnimant').map((item) => item.rule.id);
}

test('source catalog captures default and advanced Drik Vrat list entries', () => {
  const defaultRules = getObservanceCatalog();
  const allRules = getObservanceCatalog({ includeHidden: true });

  assert.ok(defaultRules.some((rule) => rule.id === 'sankashti-chaturthi-vrat'));
  assert.ok(defaultRules.some((rule) => rule.id === 'pradosh-vrat-krishna'));
  assert.ok(defaultRules.some((rule) => rule.id === 'masik-shivaratri'));
  assert.ok(defaultRules.some((rule) => rule.id === 'sawan-somwar-vrat'));
  assert.ok(defaultRules.some((rule) => rule.id === 'mangala-gauri-vrat'));
  assert.ok(defaultRules.every((rule) => rule.visibility === 'default'));

  assert.ok(allRules.some((rule) => rule.id === 'mahadwadashi' && rule.visibility === 'advanced'));
  // `karthigai-vrat` was the second occupant of the retired `visibility: 'regional'`
  // (PRD-42 W2). It is now `default` + `lens: ['tamil']`, so it reaches the catalog
  // only once the तमिऴ calendar is on — see `lens.test.ts` for the full contract.
  assert.ok(allRules.every((rule) => rule.visibility !== 'regional'));
  assert.ok(
    getObservanceCatalog({ includeHidden: true, lenses: new Set(['tamil']) })
      .some((rule) => rule.id === 'karthigai-vrat' && rule.visibility === 'default')
  );
  assert.ok(allRules.some((rule) => rule.id === 'iskcon-ekadashi' && rule.visibility === 'advanced'));
  assert.ok(allRules.length > defaultRules.length);
});

test('monthly shukla Chaturthi is labelled distinctly from the Ganesh Chaturthi festival', () => {
  const defaultRules = getObservanceCatalog();
  const shuklaChaturthi = defaultRules.find((rule) => rule.id === 'vinayaka-chaturthi-vrat');
  assert.ok(shuklaChaturthi, 'shukla chaturthi rule exists');
  // The monthly shukla Chaturthi must not read as the annual Ganesh Chaturthi festival.
  assert.equal(shuklaChaturthi.nameEn, 'Shukla Chaturthi Vrat');
  assert.equal(shuklaChaturthi.nameHi, 'शुक्ल चतुर्थी व्रत');
});

// RULEBOOK §11.1's authoritative-source set, narrowed to the hosts observance rules
// actually cite. Drik indexes the pan-Hindu calendar but carries no page for a folk
// deity's mela day (Gogaji, Tejaji, Ramdevji, Sama Chakeva, Madhushravani), so those
// rules cite a state tourism/culture portal instead. Every rule carries a SECOND,
// independent published source in the comment above it — this field holds one URL,
// §11.1 wants two readings. Keep this list closed: a new host is a review decision.
const ALLOWED_SOURCE_HOSTS = [
  'https://www.drikpanchang.com/',
  'https://www.tourism.rajasthan.gov.in/',
  'https://www.bihartourism.gov.in/',
];

// Katha catalog sources narrow to the same §11.1 set: Drik for the pan-Hindu vrat
// and festival kathas, and a state tourism portal for a folk deity Drik carries no
// katha page for (Tejaji). Keep this list closed — a new host is a review decision.
const ALLOWED_KATHA_SOURCE_HOSTS = [
  'https://www.drikpanchang.com/',
  'https://www.tourism.rajasthan.gov.in/',
];

test('all surfaced observance rules have source metadata and stable rule types', () => {
  for (const rule of OBSERVANCE_RULES) {
    assert.ok(
      ALLOWED_SOURCE_HOSTS.some((host) => rule.sourceUrl?.startsWith(host)),
      `${rule.id} sourceUrl is missing or off the §11.1 allowlist: ${rule.sourceUrl}`
    );
    assert.ok(rule.ruleType, `${rule.id} missing ruleType`);
    assert.ok(['festival', 'vrat', 'upavas', 'katha', 'regional'].includes(rule.category), `${rule.id} category`);
    assert.ok(['default', 'advanced', 'regional'].includes(rule.visibility), `${rule.id} visibility`);
  }
});

test('Vrat Katha catalog is linked to internal bilingual content without copied source bodies', () => {
  const satyanarayana = KATHA_CATALOG.find((item) => item.id === 'satyanarayana-vrat-katha');
  const pradosha = KATHA_CATALOG.find((item) => item.id === 'pradosha-vrat-katha');
  const mangalaGauri = KATHA_CATALOG.find((item) => item.id === 'mangala-gauri-vrat-katha');

  assert.ok(satyanarayana);
  assert.ok(pradosha);
  assert.ok(mangalaGauri);
  assert.equal('body' in satyanarayana, false);
  assert.equal(satyanarayana.contentStatus, 'original-content-ready');
  assert.equal(satyanarayana.languageAvailability, 'bilingual');
  assert.ok(satyanarayana.sourceUrl.includes('/vrat-katha/'));
  assert.ok(getKathaContent('satyanarayana-vrat-katha'));
});

test('Vrat Katha metadata has no dangling IDs', () => {
  const ruleIds = new Set(OBSERVANCE_RULES.map((rule) => rule.id));
  const kathaIds = new Set(KATHA_CATALOG.map((item) => item.id));
  const contentIds = new Set(KATHA_CONTENT.map((item) => item.id));

  assert.equal(kathaIds.size, KATHA_CATALOG.length, 'duplicate katha ids');
  assert.equal(contentIds.size, KATHA_CONTENT.length, 'duplicate katha content ids');

  for (const item of KATHA_CATALOG) {
    assert.ok(
      ALLOWED_KATHA_SOURCE_HOSTS.some((host) => item.sourceUrl.startsWith(host)),
      `${item.id} sourceUrl is missing or off the §11.1 allowlist: ${item.sourceUrl}`
    );
    assert.ok(item.sourceAttribution.length > 0, `${item.id} source attribution`);
    assert.ok(item.summaryHi.length > 0, `${item.id} Hindi summary`);
    assert.ok(item.summaryEn.length > 0, `${item.id} English summary`);
    assert.ok(['vrat-katha', 'festival-legend', 'mahatmya'].includes(item.kind), `${item.id} kind`);
    assert.equal(item.contentStatus, 'original-content-ready', `${item.id} content status`);
    assert.equal(item.languageAvailability, item.id === 'bol-choth-ghaunlo-katha' ? 'four-language' : 'bilingual', `${item.id} language availability`);
    assert.ok(contentIds.has(item.id), `${item.id} missing internal katha content`);
    assert.ok(item.relatedRuleIds.length > 0, `${item.id} related rules`);

    for (const ruleId of item.relatedRuleIds) {
      assert.ok(ruleIds.has(ruleId), `${item.id} references missing rule ${ruleId}`);
    }
  }

  for (const rule of OBSERVANCE_RULES) {
    for (const id of rule.alternateKathaIds ?? []) assert.ok(contentIds.has(id), `${rule.id} references missing alternate ${id}`);
    if (!rule.kathaId) continue;
    assert.ok(kathaIds.has(rule.kathaId), `${rule.id} references missing katha ${rule.kathaId}`);
  }

  for (const item of KATHA_CONTENT) {
    assert.ok(kathaIds.has(item.id), `${item.id} content has no catalog entry`);
    assert.equal(item.contentStatus, 'original-content-ready', `${item.id} content status`);
    assert.equal(item.languageAvailability, item.id === 'bol-choth-ghaunlo-katha' ? 'four-language' : 'bilingual', `${item.id} language availability`);
    assert.ok(item.sections.length >= 2, `${item.id} should include story and meaning sections`);
    for (const section of item.sections) {
      assert.ok(section.titleHi.length > 0, `${item.id}/${section.id} titleHi`);
      assert.ok(section.titleEn.length > 0, `${item.id}/${section.id} titleEn`);
      assert.ok(section.bodyHi.every((paragraph) => paragraph.length > 0), `${item.id}/${section.id} bodyHi`);
      assert.ok(section.bodyEn.every((paragraph) => paragraph.length > 0), `${item.id}/${section.id} bodyEn`);
    }
  }
});

test('default-visible katha content uses full bilingual episode retellings', () => {
  const visibleKathaIds = new Set(
    OBSERVANCE_RULES
      .filter((rule) => rule.visibility === 'default' && rule.kathaId)
      .map((rule) => rule.kathaId as string)
  );

  assert.ok(visibleKathaIds.size > 0, 'expected default-visible rules to expose kathas');

  for (const id of visibleKathaIds) {
    const item = getKathaContent(id);
    assert.ok(item, `${id} missing katha content`);
    assert.ok(item.sections.length >= 4, `${id} should be structured into readable episodes`);
    assert.equal(
      item.sections.some((section) => section.id === 'katha' || section.id === 'mahatva'),
      false,
      `${id} should not use summary-only placeholder sections`
    );
    assert.equal(
      item.sections.some((section) => /summary/i.test(section.titleEn) || section.titleHi.includes('सार')),
      false,
      `${id} should not label full content as a summary`
    );

    const paragraphCountHi = item.sections.reduce((total, section) => total + section.bodyHi.length, 0);
    const paragraphCountEn = item.sections.reduce((total, section) => total + section.bodyEn.length, 0);
    const totalHiLength = item.sections.flatMap((section) => section.bodyHi).join('').length;
    const totalEnLength = item.sections.flatMap((section) => section.bodyEn).join('').length;

    assert.ok(paragraphCountHi >= 6, `${id} should include multiple Hindi paragraphs`);
    assert.ok(paragraphCountEn >= 6, `${id} should include multiple English paragraphs`);
    assert.ok(totalHiLength >= 900, `${id} Hindi retelling is too short for full-story content`);
    assert.ok(totalEnLength >= 1100, `${id} English retelling is too short for full-story content`);
  }
});

test('source-backed Satyanarayana content follows the full five-adhyay story structure', () => {
  const item = getKathaContent('satyanarayana-vrat-katha');

  assert.ok(item, 'Satyanarayana katha content should exist');
  assert.ok(item.sourceUrls && item.sourceUrls.length >= 5, 'Satyanarayana should keep chapter-level source URLs');
  assert.ok(
    item.sourceUrls.every((url) => url.startsWith('https://www.drikpanchang.com/vrat-katha/satyanarayana/chapters/')),
    'Satyanarayana source URLs should point to verified chapter pages'
  );
  assert.deepEqual(
    item.sections.map((section) => section.id),
    ['adhyay-1', 'adhyay-2', 'adhyay-3', 'adhyay-4', 'adhyay-5'],
    'Satyanarayana should follow the five adhyay structure'
  );

  const paragraphCountHi = item.sections.reduce((total, section) => total + section.bodyHi.length, 0);
  const paragraphCountEn = item.sections.reduce((total, section) => total + section.bodyEn.length, 0);
  const totalHiLength = item.sections.flatMap((section) => section.bodyHi).join('').length;
  const totalEnLength = item.sections.flatMap((section) => section.bodyEn).join('').length;

  assert.ok(paragraphCountHi >= 20, 'Satyanarayana Hindi story should read as a full katha, not a summary');
  assert.ok(paragraphCountEn >= 20, 'Satyanarayana English story should read as a full katha, not a summary');
  assert.ok(totalHiLength >= 4200, 'Satyanarayana Hindi retelling is too short for five adhyays');
  assert.ok(totalEnLength >= 5200, 'Satyanarayana English retelling is too short for five adhyays');
});

test('Teja Dashami carries the folk-deity katha its rule links to', () => {
  const rule = OBSERVANCE_RULES.find((item) => item.id === 'teja-dashami');
  assert.ok(rule, 'teja-dashami rule should exist');
  assert.equal(rule.kathaId, 'teja-dashami-katha');

  const entry = KATHA_CATALOG.find((item) => item.id === 'teja-dashami-katha');
  assert.ok(entry, 'Tejaji katha catalog entry should exist');
  // Tejaji is a lokdevta with no Drik katha page — the §11.1 state-portal carve-out.
  assert.equal(entry.sourceUrl.startsWith('https://www.tourism.rajasthan.gov.in/'), true);
  assert.equal(entry.kind, 'festival-legend');

  const item = getKathaContent('teja-dashami-katha');
  assert.ok(item, 'Tejaji katha content should exist');
  // The legend hangs on four beats: the promise to the serpent, the rescue of the
  // cows, the wounded return, and the tanti the day is kept with.
  assert.deepEqual(
    item.sections.map((section) => section.id),
    ['kharnal-ka-balak', 'paner-ki-rah', 'jalti-jhadi-ka-nag', 'lachha-ki-gayein', 'vachan-ka-palan', 'tanti-aur-mela']
  );

  const hi = item.sections.flatMap((section) => section.bodyHi).join(' ');
  const en = item.sections.flatMap((section) => section.bodyEn).join(' ');
  for (const needle of ['खरनाल', 'लीलण', 'लाछा', 'सुरसुरा', 'तांती', 'परबतसर']) {
    assert.ok(hi.includes(needle), `Hindi retelling should name ${needle}`);
  }
  for (const needle of ['Kharnal', 'Lilan', 'Lachha', 'Sursura', 'tanti', 'Parbatsar']) {
    assert.ok(en.includes(needle), `English retelling should name ${needle}`);
  }
  // The lokdevta is named with the honorific तेजाजी / Tejaji throughout, never the
  // bare "तेजा" / "Teja" — only the fixed day-name "तेजा दशमी" / "Teja Dashami" keeps
  // the short form. Guard against a regression to disrespectful bare address.
  assert.ok(hi.includes('तेजाजी'), 'Hindi retelling should address the deity as तेजाजी');
  assert.ok(en.includes('Tejaji'), 'English retelling should address the deity as Tejaji');
  assert.ok(
    !hi.replace(/तेजा दशमी/g, '').includes('तेजा '),
    'Hindi retelling should not address the deity as bare तेजा'
  );
  assert.ok(
    !en.replace(/Teja Dashami/g, '').match(/\bTeja\b/),
    'English retelling should not address the deity as bare Teja'
  );
});

test('source-backed seasonal family kathas are full narratives, not compact summaries', () => {
  for (const id of ['karwa-chauth-vrat-katha', 'ahoi-ashtami-vrat-katha']) {
    const item = getKathaContent(id);
    assert.ok(item, `${id} content should exist`);
    assert.ok(item.sourceUrls && item.sourceUrls.length > 0, `${id} should keep verified source URLs`);
    assert.ok(
      item.sourceUrls.every((url) => url.startsWith('https://www.drikpanchang.com/')),
      `${id} source URLs should point to verified source pages`
    );
    assert.ok(item.sections.length >= 5, `${id} should have story episodes before observance meaning`);

    const paragraphCountHi = item.sections.reduce((total, section) => total + section.bodyHi.length, 0);
    const paragraphCountEn = item.sections.reduce((total, section) => total + section.bodyEn.length, 0);
    const totalHiLength = item.sections.flatMap((section) => section.bodyHi).join('').length;
    const totalEnLength = item.sections.flatMap((section) => section.bodyEn).join('').length;

    assert.ok(paragraphCountHi >= 15, `${id} Hindi story should not read like a summary`);
    assert.ok(paragraphCountEn >= 15, `${id} English story should not read like a summary`);
    assert.ok(totalHiLength >= 3000, `${id} Hindi retelling needs fuller source-backed detail`);
    assert.ok(totalEnLength >= 3600, `${id} English retelling needs fuller source-backed detail`);
  }
});

test('source-backed Ganesha Chaturthi content follows the Syamantaka and moon-curse episodes', () => {
  const item = getKathaContent('ganesha-chaturthi-vrat-katha');

  assert.ok(item, 'Ganesha Chaturthi katha content should exist');
  assert.ok(item.sourceUrls && item.sourceUrls.length >= 2, 'Ganesha Chaturthi should keep verified source URLs');
  assert.ok(
    item.sourceUrls.every((url) => url.startsWith('https://www.drikpanchang.com/vrat-katha/ganesha-chaturthi/')),
    'Ganesha Chaturthi source URLs should point to verified Ganesha Chaturthi source pages'
  );
  assert.deepEqual(
    item.sections.map((section) => section.id),
    [
      'vow-and-question',
      'satrajit-and-syamantaka',
      'krishna-clears-blame',
      'second-accusation',
      'moon-curse-origin',
      'chandra-seeks-forgiveness',
      'krishna-observes-vow',
    ],
    'Ganesha Chaturthi should follow the full Syamantaka and moon-curse episode sequence'
  );

  const paragraphCountHi = item.sections.reduce((total, section) => total + section.bodyHi.length, 0);
  const paragraphCountEn = item.sections.reduce((total, section) => total + section.bodyEn.length, 0);
  const totalHiLength = item.sections.flatMap((section) => section.bodyHi).join('').length;
  const totalEnLength = item.sections.flatMap((section) => section.bodyEn).join('').length;

  assert.ok(paragraphCountHi >= 21, 'Ganesha Chaturthi Hindi story should not read like a summary');
  assert.ok(paragraphCountEn >= 21, 'Ganesha Chaturthi English story should not read like a summary');
  assert.ok(totalHiLength >= 4200, 'Ganesha Chaturthi Hindi retelling needs fuller source-backed detail');
  assert.ok(totalEnLength >= 5200, 'Ganesha Chaturthi English retelling needs fuller source-backed detail');
});

test('source-backed Sankashti content uses monthly katha episodes', () => {
  const item = getKathaContent('sankashti-chaturthi-vrat-katha');

  assert.ok(item, 'Sankashti Chaturthi katha content should exist');
  assert.ok(item.sourceUrls && item.sourceUrls.length >= 6, 'Sankashti should keep collection and monthly source URLs');
  assert.ok(
    item.sourceUrls.includes('https://sanskritdocuments.org/doc_purana/mudgalapurANam4.html') &&
      item.sourceUrls.filter(url => url.startsWith('https://www.drikpanchang.com/vrat-katha/sankashti/')).length === 12,
    'Sankashti should cite the twelve household accounts and the intercalary Mudgala account'
  );
  assert.deepEqual(
    item.sections.map((section) => section.id),
    ['monthly-cycle', 'bhalachandra', 'vikata', 'ganadhipa', 'lambodara', 'heramba', 'ekadanta', 'krishnapingala',
      'gajanana', 'vighnaraja', 'vakratunda', 'akhuratha', 'dwijapriya', 'vibhuvana'],
    'Sankashti should be structured as a monthly katha sangrah'
  );

  const paragraphCountHi = item.sections.reduce((total, section) => total + section.bodyHi.length, 0);
  const paragraphCountEn = item.sections.reduce((total, section) => total + section.bodyEn.length, 0);
  const totalHiLength = item.sections.flatMap((section) => section.bodyHi).join('').length;
  const totalEnLength = item.sections.flatMap((section) => section.bodyEn).join('').length;

  assert.ok(paragraphCountHi >= 18, 'Sankashti Hindi story should not read like a summary');
  assert.ok(paragraphCountEn >= 18, 'Sankashti English story should not read like a summary');
  assert.ok(totalHiLength >= 3800, 'Sankashti Hindi retelling needs fuller source-backed detail');
  assert.ok(totalEnLength >= 4600, 'Sankashti English retelling needs fuller source-backed detail');
});

test('source-backed Pradosha content covers the weekday katha variants', () => {
  const item = getKathaContent('pradosha-vrat-katha');

  assert.ok(item, 'Pradosha katha content should exist');
  assert.ok(item.sourceUrls && item.sourceUrls.length >= 8, 'Pradosha should keep collection and weekday source URLs');
  assert.ok(
    item.sourceUrls.every((url) => url.startsWith('https://www.drikpanchang.com/vrat-katha/pradosha/')),
    'Pradosha source URLs should point to verified Pradosha source pages'
  );
  assert.deepEqual(
    item.sections.map((section) => section.id),
    ['ravi', 'soma', 'bhauma', 'budha', 'brihaspati', 'shukra', 'shani', 'pradosha-message'],
    'Pradosha should preserve the seven weekday katha structure'
  );

  const paragraphCountHi = item.sections.reduce((total, section) => total + section.bodyHi.length, 0);
  const paragraphCountEn = item.sections.reduce((total, section) => total + section.bodyEn.length, 0);
  const totalHiLength = item.sections.flatMap((section) => section.bodyHi).join('').length;
  const totalEnLength = item.sections.flatMap((section) => section.bodyEn).join('').length;

  assert.ok(paragraphCountHi >= 16, 'Pradosha Hindi story should not read like a summary');
  assert.ok(paragraphCountEn >= 16, 'Pradosha English story should not read like a summary');
  assert.ok(totalHiLength >= 4200, 'Pradosha Hindi retelling needs fuller source-backed detail');
  assert.ok(totalEnLength >= 5200, 'Pradosha English retelling needs fuller source-backed detail');
});

test('recurring tithi vrats resolve month by month for future years', () => {
  const observances = resolveObservancesForYearLive(2027, 'purnimant');
  const sankashti = observances.filter((item) => item.rule.id === 'sankashti-chaturthi-vrat');
  const pradosh = observances.filter((item) => item.rule.id.startsWith('pradosh-vrat-'));
  const purnima = observances.filter((item) => item.rule.id === 'purnima-vrat');

  assert.ok(sankashti.length >= 11, `expected monthly Sankashti, got ${sankashti.length}`);
  assert.ok(pradosh.length >= 22, `expected fortnightly Pradosh, got ${pradosh.length}`);
  assert.ok(purnima.length >= 11, `expected monthly Purnima Vrat, got ${purnima.length}`);
  assert.ok(pradosh.every((item) => item.rule.kathaId === 'pradosha-vrat-katha'));
});

test('annual lunar festivals fall in the nija month, skipping the adhik maas', () => {
  // 2026 has Adhik (leap) Jyeshtha, 2026-05-17 .. 2026-06-15. Vrats tied to a named
  // lunar month are observed in the nija (true) Jyeshtha, never the adhik repeat —
  // so Nirjala Ekadashi (Jyeshtha Shukla Ekadashi) is 2026-06-25, not the adhik-maas
  // Shukla Ekadashi on 2026-05-26. Regression guard for the Adhik Maas fix.
  for (const system of ['purnimant', 'amanta'] as const) {
    const nirjala = resolveObservancesForYearLive(2026, system)
      .filter((item) => item.rule.id === 'nirjala-ekadashi');
    assert.equal(nirjala.length, 1, `${system}: expected exactly one Nirjala Ekadashi in 2026`);
    const date = nirjala[0].date;
    assert.equal(
      `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
      '2026-6-25',
      `${system}: Nirjala Ekadashi 2026 should fall in nija Jyeshtha (2026-06-25)`
    );
  }

  // The adhik-maas Shukla Ekadashi (2026-05-26) must carry no named-festival label.
  assert.equal(idsFor(new Date(2026, 4, 26)).includes('nirjala-ekadashi'), false);
});

test('non-January Sankranti dates are generated from solar ingress rules', () => {
  // 14 Feb → 13 Feb: the sankranti day is the civil day CONTAINING the ingress,
  // not the day after it. This pin carried the old +1 shift that
  // `findSolarFestivalDate` applied to all twelve sankrantis (see
  // observanceDates.test.ts "sankrantis land on the civil day that contains the
  // ingress", which pins the corrected dates against published almanacs).
  const ids = idsFor(new Date(2026, 1, 13));

  assert.ok(ids.includes('kumbha-sankranti'), `expected Kumbha Sankranti on 2026-02-13, got ${ids.join(', ')}`);
});

test('weekday-in-lunar-month vrats are generated without annual crawling', () => {
  const observances = resolveObservancesForYearLive(2028, 'purnimant');
  const sawanSomwar = observances.filter((item) => item.rule.id === 'sawan-somwar-vrat');
  const mangalaGauri = observances.filter((item) => item.rule.id === 'mangala-gauri-vrat');

  assert.ok(sawanSomwar.length >= 3, `expected Sawan Mondays, got ${sawanSomwar.length}`);
  assert.ok(mangalaGauri.length >= 3, `expected Mangala Gauri Tuesdays, got ${mangalaGauri.length}`);
  assert.ok(sawanSomwar.every((item) => item.date.getDay() === 1));
  assert.ok(mangalaGauri.every((item) => item.date.getDay() === 2));
});

test('search returns default observances and can include hidden captured catalog entries', () => {
  const visible = searchObservances('satyanarayana');
  const hidden = searchObservances('mahadwadashi', { includeHidden: true });

  assert.ok(visible.some((rule) => rule.id === 'shree-satyanarayan-vrat'));
  assert.ok(visible.some((rule) => rule.kathaId === 'satyanarayana-vrat-katha'));
  assert.equal(searchObservances('mahadwadashi').length, 0);
  assert.ok(hidden.some((rule) => rule.id === 'mahadwadashi'));
});

test('kshaya Ekadashi is not dropped — Yogini Ekadashi 2026 resolves to 10 July', () => {
  // Ekadashi tithi runs 10 Jul 8:16 AM → 11 Jul 5:22 AM IST 2026, touching no
  // sunrise; drikpanchang observes the vrat on 10 July, the day it prevails.
  const live = resolveObservancesForYearLive(2026, 'purnimant');
  const yogini = live.filter((item) => item.rule.id === 'yogini-ekadashi');
  assert.equal(yogini.length, 1, 'exactly one Yogini Ekadashi in 2026');
  assert.equal(yogini[0].date.getMonth(), 6);
  assert.equal(yogini[0].date.getDate(), 10);

  // The precomputed Ujjain table (what the app actually reads) must agree.
  assert.ok(idsFor(new Date(2026, 6, 10)).includes('yogini-ekadashi'));
});

test('vriddhi tithi fires a monthly vrat once, on the first day', () => {
  // Krishna chaturthi touched both the 29 and 30 Jan 2024 sunrises (vriddhi);
  // Sankashti Chaturthi (drikpanchang: 29 Jan 2024) must not repeat on the 30th.
  assert.ok(idsFor(new Date(2024, 0, 29)).includes('sankashti-chaturthi-vrat'));
  assert.ok(!idsFor(new Date(2024, 0, 30)).includes('sankashti-chaturthi-vrat'));
});
