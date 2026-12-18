import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { buildEmptyHouses, buildGrahaReadings } from '@/panchang/grahaReading';
import { BHAVA_PLAIN, FACTOR_REASON, GRAHA_SECTION_COPY, MAITRI_LABELS } from '@/panchang/grahaReadingContent';
import { computeWholeSignHouses, houseForRashi } from '@/panchang/kundali';
import { computeCombinations, YOGA_DEFINITIONS } from '@/panchang/kundaliYoga';
import { regionalCombination } from '../regionalCombinations';
import { kannadaTextKitSafe } from '../kannadaTextKitSafe';
import { regionalKundaliControls } from '../regionalKundaliControls';
import { regionalLabel } from '../regionalLabels';
import { regionalEmptyHouse, regionalGrahaBasis, regionalReason, regionalStrength } from '../regionalGrahaFacts';

const seed = syntheticLearningChart(true, new Date(30 * 365.25 * 86400000));
const languages = ['gu', 'kn', 'mr', 'te'] as const;
const script = {
  gu: /^[\u0a80-\u0aff .,·°0-9]+$/u,
  kn: /^[\u0c80-\u0cff .,·°0-9]+$/u,
  mr: /^[\u0900-\u097f .,·°0-9]+$/u,
  te: /^[\u0c00-\u0c7f .,·°0-9]+$/u,
};

test('all counted reasons have native wording and retain the chart facts', () => {
  const seen = new Set<string>();
  for (let lagnaRashiIndex = 0; lagnaRashiIndex < 12; lagnaRashiIndex++) {
    for (let offset = 0; offset < 12; offset++) {
      const grahas = seed.grahas.map(position => {
        const rashiIndex = (position.rashiIndex + offset) % 12;
        return { ...position, rashiIndex, house: houseForRashi(rashiIndex, lagnaRashiIndex),
          siderealLongitude: rashiIndex * 30 + position.degreeInRashi };
      });
      const cards = buildGrahaReadings({ ...seed, grahas, lagnaRashiIndex, houses: computeWholeSignHouses(lagnaRashiIndex) });
      for (const card of cards) {
        for (const lang of languages) {
          const strength = regionalStrength(lang, card.graha, card.rashiIndex, card.strengthHi, card.strengthEn);
          expect(strength?.replace(/[()—]/g, '')).toMatch(script[lang]);
          if (lang === 'kn' && strength) expect(kannadaTextKitSafe(strength)).toEqual(strength);
          expect(regionalStrength(lang, card.graha, card.rashiIndex, card.strengthHi, 'saved')).toBeUndefined();
        }
        for (const reason of card.reasons) {
          seen.add(reason.id);
          for (const lang of languages) {
            const text = regionalReason(lang, card, reason);
            if (!text || !script[lang].test(text)) throw new Error(`${lang} ${reason.id} missing or wrong script: ${text}`);
            if (lang === 'kn' && kannadaTextKitSafe(text) !== text) throw new Error(text);
            if (reason.id === 'combust') expect(text).toContain(reason.textEn.match(/\d+°/)![0]);
          }
        }
      }
    }
  }
  expect([...seen].sort()).toEqual(Object.keys(FACTOR_REASON).sort());
});

test.each(languages)('keeps placement and lordship evidence separate in %s', lang => {
  const card = buildGrahaReadings(seed).find(c => c.graha === 'saturn')!;
  const basis = card.basis.map(node => regionalGrahaBasis(lang, node));
  const [fifth, sixth] = {
    gu: ['પંચમ', 'ષષ્ઠ'], kn: ['ಪಂಚಮ', 'ಷಷ್ಠ'], mr: ['पंचम', 'षष्ठ'], te: ['పంచమ', 'షష్ఠ'],
  }[lang];
  expect(basis).toHaveLength(3);
  for (const line of basis) {
    expect(line).toMatch(script[lang]);
    expect(line).toContain(sixth);
  }
  expect(basis[1]).toContain(fifth);
  const lordship = card.reasons.find(r => r.id === 'lord-trikona')!;
  expect(regionalReason(lang, card, lordship)).toContain(fifth);
  expect(regionalReason(lang, card, lordship)).not.toContain(sixth);
  expect(regionalReason(lang, card, { ...lordship, textHi: 'पुराना' })).toBeUndefined();
  expect(regionalReason(lang, card, { ...lordship, textEn: 'old' })).toBeUndefined();
  expect(regionalReason('hi', card, lordship)).toBeUndefined();
  expect(regionalReason('en', card, lordship)).toBeUndefined();
});

test.each(languages)('renders house topics, card placements, ruled and empty houses in %s', lang => {
  const check = (text?: string) => {
    expect(text?.replace(/[()—]/g, '')).toMatch(script[lang]);
    if (lang === 'kn' && text) expect(kannadaTextKitSafe(text)).toEqual(text);
  };
  for (const area of BHAVA_PLAIN) {
    check(regionalLabel(lang, area.shortHi, area.shortEn));
    check(regionalLabel(lang, area.hi, area.en));
  }
  for (const card of buildGrahaReadings(seed)) {
    check(regionalLabel(lang, card.placeHi, card.placeEn));
    card.rulesEn.forEach((en, n) => check(regionalLabel(lang, card.rulesHi[n], en)));
  }
  for (const entry of buildEmptyHouses(seed).houses) {
    const line = regionalEmptyHouse(lang, entry);
    check(line);
    for (const h of [entry.house, entry.lordHouse]) {
      const area = BHAVA_PLAIN[h - 1];
      expect(line).toContain(regionalLabel(lang, area.shortHi, area.shortEn));
    }
    expect(regionalEmptyHouse(lang, { ...entry, lineHi: 'पुराना' })).toBeUndefined();
    expect(regionalEmptyHouse(lang, { ...entry, lineEn: 'older' })).toBeUndefined();
  }
});

test.each(languages)('preserves dates, direction, identifiers and transit houses in %s', lang => {
  const startKey = '2026-12-31T18:29:00Z';
  const endKey = '2026-12-31T18:30:00Z';
  const line = regionalGrahaBasis(lang, { kind: 'dasha', lord: 'venus', level: 'antar', startKey, endKey });
  expect(line).toContain('2026-12-31 → 2027-01-01');
  const transit = regionalGrahaBasis(lang, { kind: 'gochar', graha: 'mars', asOfKey: endKey,
    fromMoonHouse: 3, fromLagnaHouse: 4, aspectsFromLagna: [7, 10, 11] });
  expect(transit).toContain('7, 10, 11 · 2027-01-01');
  const first = regionalGrahaBasis(lang, { kind: 'bhava', house: 1, rashiIndex: 0 });
  expect(first?.replace('=', '')).toMatch(script[lang]);
  expect(regionalGrahaBasis(lang, { kind: 'yoga', yogaId: 'kept-8' })).toContain(' · kept-8');
  const relation = regionalGrahaBasis(lang, { kind: 'relation', from: 'moon', to: 'sun', relation: 'friend' });
  expect(relation).toMatch({ gu: /^ચંદ્ર.*સૂર્ય/, kn: /^ಚಂದ್ರ.*ಸೂರ್ಯ/, mr: /^चंद्र.*सूर्य/, te: /^చంద్రుడి.*సూర్యుడు/ }[lang]);
});

test.each(languages)('uses the same localized yoga name for the reading and its evidence in %s', lang => {
  const editions = require('@/data/kundali/regional-yoga.json');
  for (const { id } of YOGA_DEFINITIONS) {
    const label = regionalGrahaBasis(lang, { kind: 'yoga', yogaId: id });
    expect(label).toEqual(editions[id][lang].title);
    expect(label).not.toMatch(/[A-Za-z]/);
  }
  for (const yogaId of ['source', 'constructor', 'kept-8']) {
    expect(regionalGrahaBasis(lang, { kind: 'yoga', yogaId })).toContain(' · ' + yogaId);
  }
});

test.each(languages)('binds endings to the house and keeps the measured gap and retrograde names in %s', lang => {
  for (const gap of [0, 10, 10.5]) {
    const grahas = seed.grahas.map(g => g.graha === 'mercury'
      ? { ...g, retrograde: true, degreeInRashi: g.degreeInRashi + gap, siderealLongitude: g.siderealLongitude + gap }
      : g);
    const chart = { ...seed, grahas };
    const matches = computeCombinations(chart, { cap: 40 }).filter(c => c.id === 'yoga-budhaditya' ||
      (c.kind === 'conjunction' && c.grahas.includes('mercury')));
    expect(matches).toHaveLength(2);
    for (const c of matches) {
      const text = regionalCombination(lang, chart, c, 'adult')!.text;
      expect(text).toContain({ gu: 'તૃતીય ભાવમાં (', kn: 'ತೃತೀಯ ಭಾವದಲ್ಲಿ (', mr: 'तृतीय भावात (', te: 'తృతీయ భావంలో (' }[lang]);
      expect(text).toContain(gap === 10.5 ? '10°30′' : gap + '°00′');
      expect(text).toContain({ gu: 'વક્રી ગ્રહ — બુધ', kn: 'ವಕ್ರಗತಿಯ ಗ್ರಹ — ಬುಧ', mr: 'वक्री ग्रह — बुध', te: 'వక్రగతిలో — బుధుడు' }[lang]);
      const wide = { gu: 'નજીકની યુતિ નથી', kn: 'ನಿಕಟ ಯುತಿಯಲ್ಲ', mr: 'जवळची युती नाही', te: 'దగ్గరి యుతి కాదు' }[lang];
      expect(text.includes(wide)).toBe(gap > 10);
    }
  }
});

test.each(languages)('report facts, practices and spoken controls use regional text in %s', lang => {
  const native = (value?: string) => {
    if (!value || /[A-Za-z]/.test(value) || (lang !== 'mr' && /[\u0900-\u097f]/u.test(value))) throw new Error(`${lang} missing copy: ${value}`);
    if (lang === 'kn') expect(kannadaTextKitSafe(value)).toEqual(value);
  };
  const ui = regionalKundaliControls(lang)!;
  [ui.done, ui.back, ui.close, ui.period, ui.empty, ui.basis(ui.empty, false)].forEach(native);
  for (const line of GRAHA_SECTION_COPY.body) native(regionalLabel(lang, line.hi, line.en));
  for (const card of buildGrahaReadings(seed)) {
    const name = regionalLabel(lang, card.nameHi, card.nameEn)!;
    [name, ui.learn(name), ui.lord(name), ui.reading(name), ui.basis(name, true), ui.open(name), ui.chant(name)].forEach(native);
    native(regionalLabel(lang, card.karakaHi, card.karakaEn));
    native(regionalLabel(lang, card.toneLabelHi, card.toneLabelEn));
    native(regionalLabel(lang, card.toneLineHi, card.toneLineEn));
    native(regionalLabel(lang, card.upay.daanHi, card.upay.daanEn));
    native(regionalLabel(lang, card.upay.sevaHi, card.upay.sevaEn));
    if (card.maitri) {
      for (const kind of ['friends', 'enemies', 'neutral'] as const) {
        const label = MAITRI_LABELS[kind];
        native(regionalLabel(lang, label.hi + ': ' + card.maitri[`${kind}Hi`], label.en + ': ' + card.maitri[`${kind}En`]));
      }
    }
  }
});
