import { houseFactor } from '@/panchang/grahaReading';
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

test.each(languages)('directional strength claims match the chart factor in %s', lang => {
  const term = { gu: 'દિગ્બળ', kn: 'ದಿಗ್ಬಲ', mr: 'दिग्बळ', te: 'దిగ్బలం' }[lang];
  for (const graha of ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'] as const) {
    for (let house = 1; house <= 12; house++) {
      const input: NarrativeInput = { graha, house, dignity: 'own', relation: null, ruledHouses: [], combust: false, retrograde: false };
      const { quote } = placement(input)(lang);
      const directional = houseFactor(graha, house)?.id === 'house-digbala';
      if (!directional) expect(quote).not.toMatch(/દિગ્બળ|ದಿಗ್ಬಲ|दिग्ब[लळ]|దిగ్బలం/);
      else if (composeNarrative(input)?.leadEn.includes('directional strength')) expect(quote).toContain(term);
    }
  }
});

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

const houses = {
  gu: ['પહેલા', 'બીજા', 'ત્રીજા', 'ચોથા', 'પાંચમા', 'છઠ્ઠા', 'સાતમા', 'આઠમા', 'નવમા', 'દસમા', 'અગિયારમા', 'બારમા'],
  kn: ['ಮೊದಲ', 'ಎರಡನೇ', 'ಮೂರನೇ', 'ನಾಲ್ಕನೇ', 'ಐದನೇ', 'ಆರನೇ', 'ಏಳನೇ', 'ಎಂಟನೇ', 'ಒಂಬತ್ತನೇ', 'ಹತ್ತನೇ', 'ಹನ್ನೊಂದನೇ', 'ಹನ್ನೆರಡನೇ'],
  mr: ['पहिल्या', 'दुसऱ्या', 'तिसऱ्या', 'चौथ्या', 'पाचव्या', 'सहाव्या', 'सातव्या', 'आठव्या', 'नवव्या', 'दहाव्या', 'अकराव्या', 'बाराव्या'],
  te: ['మొదటి', 'రెండో', 'మూడో', 'నాలుగో', 'ఐదో', 'ఆరో', 'ఏడో', 'ఎనిమిదో', 'తొమ్మిదో', 'పదో', 'పదకొండో', 'పన్నెండో'],
};
const houseWord = { gu: 'ભાવ', kn: 'ಭಾವ', mr: 'भाव', te: 'భావ' };

test.each(languages)('Saturn distinguishes all twelve houses across all four strengths in %s', lang => {
  const [seriousness, stinginess, consent, support] = {
    gu: ['ગંભીરતા', 'કંજૂસાઈ', 'સંમતિ', 'સહારો'],
    kn: ['ಗಾಂಭೀರ್ಯ', 'ಜಿಪುಣತನ', 'ಒಪ್ಪಿಗೆ', 'ನೆರವು'],
    mr: ['गांभीर्य', 'कंजूषपणा', 'संमती', 'आधार'],
    te: ['గాంభీర్యం', 'పొదుపుకీ పిసినారితనానికీ మధ్య తేడా', 'అంగీకార', 'సాయం'],
  }[lang];
  const quotes = new Set<string>();
  const advice = new Set<string>();
  for (let house = 1; house <= 12; house++) {
    for (const [dignity, relation] of [['own', null], ['neutral', 'friend'], ['neutral', null], ['debilitated', null]] as const) {
      const input: NarrativeInput = { graha: 'saturn', house, dignity, relation, ruledHouses: [], combust: false, retrograde: false };
      const core = placement(input)(lang);
      const withFacts = placement({ ...input, ruledHouses: [9, 10], combust: true, retrograde: true })(lang);
      expect(core.lead).toBe(core.quote);
      expect(core.quote).toContain(houses[lang][house - 1] + ' ' + houseWord[lang]);
      expect(withFacts.lead.startsWith(core.quote + ' ')).toBe(true);
      expect(withFacts.tend).toBe(core.tend);
      expect(withFacts.lead).toMatch(script[lang]);
      expect(core.tend).toMatch(script[lang]);
      if (lang === 'kn') expect(kannadaTextKitSafe(withFacts.lead + core.tend)).toBe(withFacts.lead + core.tend);
      if (house === 1 && dignity === 'own') expect(core.tend).toContain(seriousness);
      if (house === 2 && relation === 'friend') expect(core.tend).toContain(stinginess);
      if (house === 7 && relation === 'friend') expect(core.tend).toContain(consent);
      if (house === 12 && dignity === 'debilitated') expect(core.tend).toContain(support);
      quotes.add(core.quote);
      advice.add(core.tend);
    }
  }
  expect(quotes.size).toBe(48);
  expect(advice.size).toBe(48);
});

test.each(languages)('Rahu and Ketu keep one reading per house without modifiers in %s', lang => {
  const names = { gu: ['રાહુ', 'કેતુ'], kn: ['ರಾಹು', 'ಕೇತು'], mr: ['राहू', 'केतू'], te: ['రాహువు', 'కేతువు'] }[lang];
  const quotes = new Set<string>();
  const advice = new Set<string>();
  for (const graha of ['rahu', 'ketu'] as const) {
    for (let house = 1; house <= 12; house++) {
      const input: NarrativeInput = { graha, house, dignity: 'neutral', relation: null, ruledHouses: [], combust: false, retrograde: true };
      const core = placement(input)(lang);
      expect(core.lead).toBe(core.quote);
      expect(core.quote).toContain(names[graha === 'rahu' ? 0 : 1]);
      expect(core.quote).toContain(houses[lang][house - 1] + ' ' + houseWord[lang]);
      expect(core.quote).toMatch(script[lang]);
      expect(core.tend).toMatch(script[lang]);
      if (lang === 'kn') expect(kannadaTextKitSafe(core.lead + core.tend)).toBe(core.lead + core.tend);
      for (const [dignity, relation] of [['own', null], ['neutral', 'friend'], ['debilitated', null]] as const) {
        const same = placement({ ...input, dignity, relation })(lang);
        expect(same.lead).toBe(core.lead);
        expect(same.tend).toBe(core.tend);
      }
      quotes.add(core.quote);
      advice.add(core.tend);
    }
  }
  expect(quotes.size).toBe(24);
  expect(advice.size).toBe(24);
});

test.each(languages)('Sun in all twelve houses keeps its own care and only lordship in %s', lang => {
  const quotes = new Set<string>();
  const advice = new Set<string>();
  for (let house = 1; house <= 12; house++) {
    for (const [dignity, relation] of [['own', null], ['neutral', 'friend'], ['neutral', null], ['debilitated', null]] as const) {
      const input: NarrativeInput = { graha: 'sun', house, dignity, relation, ruledHouses: [], combust: false, retrograde: false };
      const core = placement(input)(lang);
      const lord = placement({ ...input, ruledHouses: [4] })(lang);
      const extra = placement({ ...input, ruledHouses: [4], retrograde: true, combust: true })(lang);
      expect(core.quote).toContain(houses[lang][house - 1] + ' ' + houseWord[lang]);
      expect(lord.lead.startsWith(core.quote + ' ')).toBe(true);
      expect(lord.lead).toBe(extra.lead);
      expect(lord.lead).toMatch(script[lang]);
      expect(lord.tend).toBe(core.tend);
      expect(core.tend).toMatch(script[lang]);
      if (lang === 'kn') expect(kannadaTextKitSafe(lord.lead + core.tend)).toBe(lord.lead + core.tend);
      quotes.add(core.quote);
      advice.add(core.tend);
    }
  }
  expect(quotes.size).toBe(48);
  expect(advice.size).toBe(48);
});

test.each(languages)('Moon in all twelve houses keeps its own care with lordship and combustion in %s', lang => {
  const quotes = new Set<string>();
  const advice = new Set<string>();
  for (let house = 1; house <= 12; house++) {
    for (const [dignity, relation] of [['own', null], ['neutral', 'friend'], ['neutral', null], ['debilitated', null]] as const) {
      const input: NarrativeInput = { graha: 'moon', house, dignity, relation, ruledHouses: [], combust: false, retrograde: false };
      const core = placement(input)(lang);
      const lord = placement({ ...input, ruledHouses: [4] })(lang);
      const extra = placement({ ...input, ruledHouses: [4], retrograde: true, combust: true })(lang);
      expect(core.quote).toContain(houses[lang][house - 1] + ' ' + houseWord[lang]);
      expect(lord.lead.startsWith(core.quote + ' ')).toBe(true);
      const combust = placement({ ...input, ruledHouses: [4], combust: true })(lang);
      expect(combust.lead.startsWith(lord.lead + ' ')).toBe(true);
      expect(combust.lead).toBe(extra.lead);
      expect(combust.tend).toBe(core.tend);
      expect(combust.lead).toMatch(script[lang]);
      expect(lord.lead).toMatch(script[lang]);
      expect(lord.tend).toBe(core.tend);
      expect(core.tend).toMatch(script[lang]);
      if (lang === 'kn') expect(kannadaTextKitSafe(combust.lead + core.tend)).toBe(combust.lead + core.tend);
      quotes.add(core.quote);
      advice.add(core.tend);
    }
  }
  expect(quotes.size).toBe(48);
  expect(advice.size).toBe(48);
});

for (const [graha, ruledHouses, names] of [
  ['mars', [3, 8], { gu: 'મંગળ', kn: 'ಕುಜ', mr: 'मंगळ', te: 'కుజు' }],
  ['venus', [2, 9], { gu: 'શુક્ર', kn: 'ಶುಕ್ರ', mr: 'शुक्र', te: 'శుక్రు' }],
  ['jupiter', [4, 7], { gu: 'ગુરુ', kn: 'ಗುರು', mr: 'गुरू', te: 'గురు' }],
  ['mercury', [1, 10], { gu: 'બુધ', kn: 'ಬುಧ', mr: 'बुध', te: 'బుధు' }],
] as const) {
  test.each(languages)(`${graha} distinguishes each house and strength with all modifiers in %s`, lang => {
    const quotes = new Set<string>();
    const advice = new Set<string>();
    for (let house = 1; house <= 12; house++) {
      for (const [dignity, relation] of [['own', null], ['neutral', 'friend'], ['neutral', null], ['debilitated', null]] as const) {
        const input: NarrativeInput = { graha, house, dignity, relation, ruledHouses: [], combust: false, retrograde: false };
        const core = placement(input)(lang);
        expect(core.lead).toBe(core.quote);
        expect(core.quote).toContain(names[lang]);
        expect(core.quote).toContain(houses[lang][house - 1] + ' ' + houseWord[lang]);
        expect(core.tend).toMatch(script[lang]);
        let previous = core.lead;
        for (const [combust, retrograde] of [[false, false], [true, false], [true, true]] as const) {
          const full = placement({ ...input, ruledHouses, combust, retrograde })(lang);
          expect(full.lead.startsWith(previous + ' ')).toBe(true);
          expect(full.lead).toMatch(script[lang]);
          expect(full.tend).toBe(core.tend);
          if (lang === 'kn') expect(kannadaTextKitSafe(full.lead + full.tend)).toBe(full.lead + full.tend);
          previous = full.lead;
        }
        quotes.add(core.quote);
        advice.add(core.tend);
      }
    }
    expect(quotes.size).toBe(48);
    expect(advice.size).toBe(48);
  });
}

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
