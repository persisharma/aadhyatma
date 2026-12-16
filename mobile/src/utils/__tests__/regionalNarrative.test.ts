import { composeNarrative, type NarrativeInput } from '@/panchang/grahaReadingNarrative';
import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { learningReadings } from '@/panchang/kundaliLearning';
import { buildDashaGuide } from '@/panchang/dashaGuide';
import type { BasisNode } from '@/panchang/kundaliBasis';
import { kannadaTextKitSafe } from '../kannadaTextKitSafe';
import { regionalNarrative } from '../regionalNarrative';

const at = new Date(30 * 365.25 * 86400000);
const chart = syntheticLearningChart(true, at);
const languages = ['gu', 'kn', 'mr', 'te'] as const;
const script = {
  gu: /^[\u0a80-\u0aff .,!?]+$/u,
  kn: /^[\u0c80-\u0cff .,!?]+$/u,
  mr: /^[\u0900-\u097f .,!?]+$/u,
  te: /^[\u0c00-\u0c7f .,!?]+$/u,
};

function placement(input: NarrativeInput) {
  const { graha, house, dignity, relation, ruledHouses, combust, retrograde } = input;
  const basis: BasisNode[] = [
    { kind: 'graha', graha, house, dignity, combust, retrograde,
      signRelation: relation === 'friend' || relation === 'enemy' ? relation : undefined },
    ...ruledHouses.map((ofHouse): BasisNode => ({ kind: 'lord', graha, ofHouse, inHouse: house })),
  ];
  const original = composeNarrative(input)!;
  return (lang: typeof languages[number]) =>
    regionalNarrative(lang, { graha, house, basis }, original.leadHi, original.leadEn)!;
}

test.each(languages)('Saturn has a distinct reading and advice for each sixth-house placement in %s', lang => {
  const leads = new Set();
  const advice = new Set();
  for (const [dignity, relation] of [['own', null], ['neutral', 'friend'], ['neutral', null], ['debilitated', null]] as const) {
    const text = placement({ graha: 'saturn', house: 6, dignity, relation, ruledHouses: [5, 6], combust: true, retrograde: true })(lang);
    expect(text.lead).toMatch(script[lang]);
    expect(text.tend).toMatch(script[lang]);
    expect(text.lead).toMatch(/^.{60}/);
    expect(text.lead.startsWith(text.quote + ' ')).toBe(true);
    if (lang === 'kn') expect(kannadaTextKitSafe(text.lead + text.tend)).toBe(text.lead + text.tend);
    leads.add(text.quote);
    advice.add(text.tend);
  }
  expect(leads.size).toBe(4);
  expect(advice.size).toBe(4);
});

test.each(languages)('Saturn distinguishes self and family across all four strengths in %s', lang => {
  const expected = {
    gu: ['પહેલા ભાવ', 'બીજા ભાવ', 'ગંભીરતા', 'કંજૂસાઈ'],
    kn: ['ಮೊದಲ ಭಾವ', 'ಎರಡನೇ ಭಾವ', 'ಗಾಂಭೀರ್ಯ', 'ಜಿಪುಣತನ'],
    mr: ['पहिल्या भाव', 'दुसऱ्या भाव', 'गांभीर्य', 'कंजूषपणा'],
    te: ['మొదటి భావ', 'రెండో భావ', 'గాంభీర్యం', 'పొదుపుకీ పిసినారితనానికీ మధ్య తేడా'],
  }[lang];
  const quotes = new Set<string>();
  const advice = new Set<string>();
  for (const house of [1, 2]) {
    for (const [dignity, relation] of [['own', null], ['neutral', 'friend'], ['neutral', null], ['debilitated', null]] as const) {
      const input: NarrativeInput = { graha: 'saturn', house, dignity, relation, ruledHouses: [], combust: false, retrograde: false };
      const core = placement(input)(lang);
      const withFacts = placement({ ...input, ruledHouses: [9, 10], combust: true, retrograde: true })(lang);
      expect(core.lead).toBe(core.quote);
      expect(core.quote).toContain(expected[house - 1]);
      expect(withFacts.lead.startsWith(core.quote + ' ')).toBe(true);
      expect(withFacts.tend).toBe(core.tend);
      expect(withFacts.lead).toMatch(script[lang]);
      expect(core.tend).toMatch(script[lang]);
      if (lang === 'kn') expect(kannadaTextKitSafe(withFacts.lead + core.tend)).toBe(withFacts.lead + core.tend);
      if (house === 1 && dignity === 'own') expect(core.tend).toContain(expected[2]);
      if (house === 2 && relation === 'friend') expect(core.tend).toContain(expected[3]);
      quotes.add(core.quote);
      advice.add(core.tend);
    }
  }
  expect(quotes.size).toBe(8);
  expect(advice.size).toBe(8);
});

test.each(languages)('only applicable modifiers follow the core reading in %s', lang => {
  for (const graha of ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const) {
    const node = graha === 'rahu' || graha === 'ketu';
    const single = graha === 'sun' || graha === 'moon';
    const input: NarrativeInput = { graha, house: 3, dignity: 'neutral', relation: null, ruledHouses: node ? [] : single ? [8] : [9, 12], combust: false, retrograde: false };
    const base = placement(input)(lang);
    const close = placement({ ...input, combust: true })(lang);
    const both = placement({ ...input, combust: true, retrograde: true })(lang);
    expect(base.lead === base.quote).toBe(node);
    expect(close.lead.startsWith(base.lead)).toBe(true);
    expect(both.lead.startsWith(close.lead)).toBe(true);
    expect(close.lead === base.lead).toBe(node || graha === 'sun');
    expect(both.lead === close.lead).toBe(node || single);
    if (node) continue;
    const suffix = both.lead.slice(both.quote.length);
    expect(suffix).toMatch(script[lang]);
    expect(suffix).not.toMatch(/@|undefined|आपके|होने से|बार-बार/);
    if (lang === 'kn') expect(kannadaTextKitSafe(suffix)).toBe(suffix);
  }
});

test('guide, explorer and report agree, while other text and source languages retain their own rendering', () => {
  const card = learningReadings(chart, at).find(c => c.graha === 'saturn')!;
  const { leadHi, leadEn } = card.narrative!;
  // The Saturn period in this fixture ended before adulthood.
  expect(buildDashaGuide(chart, 'saturn', at)).toBeNull();
  const guide = buildDashaGuide(chart, 'jupiter', at)!;
  const future = learningReadings(chart, at).find(c => c.graha === guide.lord)!;
  const futureReading = regionalNarrative('te', future, future.narrative!.leadHi, future.narrative!.leadEn);
  expect(futureReading).toBeDefined();
  const reading = regionalNarrative('te', card, leadHi, leadEn);
  expect(reading?.lead).toContain('పంచమ మరియు షష్ఠ');
  expect(regionalNarrative('te', { graha: guide.lord, house: guide.house, basis: guide.basis },
    guide.reading.hi.join(' '), guide.reading.en.join(' '))).toEqual(futureReading);
  expect(regionalNarrative('mr', card, 'old report', leadEn)).toBeUndefined();
  expect(regionalNarrative('gu', card, leadHi, 'changed')).toBeUndefined();
  expect(regionalNarrative('hi', card, leadHi, leadEn)).toBeUndefined();
  expect(regionalNarrative('en', card, leadHi, leadEn)).toBeUndefined();
});
