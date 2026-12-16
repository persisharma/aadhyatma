import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { buildGrahaReadings } from '@/panchang/grahaReading';
import { FACTOR_REASON } from '@/panchang/grahaReadingContent';
import { computeWholeSignHouses, houseForRashi } from '@/panchang/kundali';
import { kannadaTextKitSafe } from '../kannadaTextKitSafe';
import { regionalGrahaBasis, regionalReason } from '../regionalGrahaFacts';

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
