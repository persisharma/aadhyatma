import { regionalGrahaBullets } from '@/utils/regionalGrahaBullets';
import { regionalNarrative } from '@/utils/regionalNarrative';
import { regionalGrahaBasis, regionalStrength, regionalReason } from '@/utils/regionalGrahaFacts';
import { regionalLabel } from '@/utils/regionalLabels';
import { readingExamples } from '../kundaliReadingExamples';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import * as Native from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { getAshtakam } from '@/data/ashtakam';
import { getChalisa } from '@/data/chalisaRegistry';
import { getKavacham } from '@/data/kavacham';
import { vishnuSahasranamaChaptersManifest } from '@/data/vishnu-sahasranama';
import { GRAHA_BEEJ_JAPA_ID } from '@/data/japam/grahaBeej';
import { GRAHA_UPAY } from '@/panchang/grahaReadingContent';
import { GRAHA_ORDER, computeWholeSignHouses, getCurrentDasha, houseForRashi } from '@/panchang/kundali';
import { basisLabelEn } from '@/panchang/kundaliBasis';
import { learningReadings } from '@/panchang/kundaliLearning';
import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { GrahaDetail, GrahaList, PracticeChoices, ReadingFocus, ReadingReasons } from '../KundaliReadings';

let mockFactor = 1;
jest.mock('@/contexts/FontScaleContext', () => ({ useFontScale: () => ({ factor: mockFactor }) }));
const at = new Date('2026-12-17T06:00:00Z');
const chart = syntheticLearningChart(true, at);
const props = { chart, at, graha: 'sun' as const, onGraha: jest.fn(), onWhy: jest.fn(), onPractice: jest.fn(), onBack: jest.fn(), onReference: jest.fn(), onEntry: jest.fn(), onDaan: jest.fn() };
const roots: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => roots.splice(0).forEach(root => root.unmount()));
  jest.clearAllMocks();
  jest.restoreAllMocks();
  mockFactor = 1;
});
function render(node: React.ReactNode, lang: Lang = 'en') {
  let root!: TestRenderer.ReactTestRenderer;
  act(() => { root = TestRenderer.create(
    <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 20, left: 0 }}>
      <GitaLanguageProvider initialLang={lang}>{node}</GitaLanguageProvider>
    </SafeAreaInsetsContext.Provider>
  ); });
  roots.push(root);
  return {
    tap: (testID: string) => act(() => { root.root.findByProps({ testID }).props.onPress(); }),
    text: () => root.root.findAllByType(Native.Text).map(t => React.Children.toArray(t.props.children).join('')).join('\n'),
    root,
  };
}

test('overview follows an empty work house’s ruler, relationship occupant and the actual current lord', () => {
  const ui = render(<ReadingFocus {...props} />);
  ui.tap('kundali-why-mercury');
  expect(props.onWhy).toHaveBeenCalledWith('mercury');
  ui.tap('kundali-focus-relationships');
  ui.tap('kundali-practice-moon');
  expect(props.onPractice).toHaveBeenCalledWith('moon');
  ui.tap('kundali-focus-dasha');
  const lord = getCurrentDasha(chart, at)!.maha.lord;
  ui.tap(`kundali-why-${lord}`);
  expect(props.onWhy).toHaveBeenLastCalledWith(lord);
});

test('the short leadership example follows the same house and strength as its full narrative', () => {
  const atLagna = (lagna: number) => ({
    ...chart, lagnaRashiIndex: lagna, lagnaLongitude: lagna * 30,
    houses: computeWholeSignHouses(lagna),
    grahas: chart.grahas.map(p => {
      const rashiIndex = p.graha === 'sun' ? (lagna + 9) % 12 : p.rashiIndex;
      return { ...p, rashiIndex, siderealLongitude: rashiIndex * 30 + 5, house: houseForRashi(rashiIndex, lagna) };
    }),
  });
  const weak = atLagna(9);
  const strong = atLagna(3);
  const example = 'Taking responsibility can help you earn trust, even if recognition comes slowly.';
  const focus = render(<ReadingFocus {...props} chart={weak} />);
  expect(focus.text()).toContain(example);
  const detail = render(<GrahaDetail {...props} chart={weak} />);
  expect(detail.text()).toContain(example);
  detail.tap('kundali-reading-full');
  expect(detail.text()).toContain(learningReadings(weak, at)[0].narrative!.leadEn);
  const changed = render(<ReadingFocus {...props} chart={strong} />);
  expect(changed.text()).not.toContain(example);
  expect(changed.text()).toContain(learningReadings(strong, at)[0].givesEn[0]);
});

test('all nine rows open personal details, with the approved reading, explanation and reference available', () => {
  const ui = render(<GrahaList {...props} />);
  for (const graha of GRAHA_ORDER) ui.tap(`kundali-graha-${graha}`);
  expect(props.onGraha.mock.calls.flat()).toEqual(GRAHA_ORDER);
  const detail = render(<GrahaDetail {...props} />);
  const card = learningReadings(chart, at)[0];
  expect(detail.text()).toContain(card.givesEn[0]);
  expect(detail.text()).toContain(card.careEn[0]);
  expect(detail.text()).not.toContain(card.narrative!.leadEn);
  detail.tap('kundali-reading-full');
  expect(detail.text()).toContain(card.narrative!.leadEn);
  detail.tap('kundali-reading-reference');
  expect(props.onReference).toHaveBeenCalledWith('sun');
  detail.tap('kundali-reading-back');
  expect(props.onBack).toHaveBeenCalledTimes(1);
});

test('reasons preserve counted votes, chart basis, calculations, terminology and selected graha', () => {
  const ui = render(<ReadingReasons {...props} />);
  const card = learningReadings(chart, at)[0];
  for (const reason of card.reasons) expect(ui.text()).toContain(reason.textEn);
  for (const node of card.basis) expect(ui.text()).toContain(basisLabelEn(node));
  expect(ui.text()).toContain(chart.grahas[0].siderealLongitude.toFixed(6));
  ui.tap('kundali-terms');
  expect(ui.text()).toContain('Reading sign strength');
  ui.tap('kundali-sheet-close');
  ui.tap('kundali-reasons-details');
  expect(props.onGraha).toHaveBeenCalledWith('sun');
});

test.each(GRAHA_ORDER)('%s opens only the chosen practice, subject to the reviewed mapping', graha => {
  const ui = render(<PracticeChoices {...props} graha={graha} />);
  const upay = GRAHA_UPAY[graha];
  ui.tap('kundali-choice-japam');
  expect(ui.text()).toContain(upay.mantraHi);
  expect(ui.text()).not.toContain(upay.sevaEn);
  expect(props.onEntry).not.toHaveBeenCalled();
  ui.tap('kundali-choice-open');
  expect(props.onEntry).toHaveBeenCalledWith(GRAHA_BEEJ_JAPA_ID[graha]);
  ui.tap('kundali-choice-paath');
  expect(ui.text()).not.toContain(upay.mantraHi);
  const id = upay.practiceSourceId;
  if (id === 'vishnu-sahasranama') {
    expect(ui.text()).toContain('Choose a chapter');
    expect(ui.text()).toContain(`${vishnuSahasranamaChaptersManifest.length} chapters`);
  } else {
    const reader = id.endsWith('-chalisa') ? getChalisa(id)
      : id.endsWith('-kavacham') ? getKavacham(id) : getAshtakam(id);
    expect(reader.id).toBe(id);
    expect(ui.text()).toContain(reader.verses[0].lines.join('\n'));
  }
  ui.tap('kundali-choice-open');
  expect(props.onEntry).toHaveBeenLastCalledWith(upay.practiceSourceId);
  ui.tap('kundali-choice-daan');
  expect(ui.text()).toContain(upay.daanEn);
  ui.tap('kundali-choice-open');
  ui.tap('kundali-choice-seva');
  expect(ui.text()).toContain(upay.sevaEn);
  ui.tap('kundali-choice-open');
  ui.tap('kundali-choice-clothing');
  ui.tap('kundali-choice-open');
  expect(props.onDaan).toHaveBeenCalledTimes(1);
  expect(props.onEntry).toHaveBeenCalledTimes(2);
});

test('dismissing a practice via Android Back leaves the choices available and opens nothing', () => {
  const ui = render(<PracticeChoices {...props} />);
  ui.tap('kundali-choice-daan');
  act(() => { ui.root.root.findByType(Native.Modal).props.onRequestClose(); });
  expect(ui.root.root.findAllByType(Native.Modal)).toHaveLength(0);
  expect(props.onDaan).not.toHaveBeenCalled();
  ui.tap('kundali-choice-seva');
  expect(ui.text()).toContain(GRAHA_UPAY.sun.sevaEn);
});

test('no current period does not offer a stale Dasha reading', () => {
  const ui = render(<ReadingFocus {...props} chart={{ ...chart, vimshottari: [] }} />);
  expect(ui.text()).not.toContain('Current Dasha');
  ui.tap('kundali-focus-relationships');
  expect(ui.text()).toContain('Moon');
});

test('no personal reading, practices or placement advice for a child even on a stale detail route', () => {
  const child = { ...props, chart: syntheticLearningChart(false, at) };
  const ui = render(<><ReadingFocus {...child} /><GrahaList {...child} /><GrahaDetail {...child} /><ReadingReasons {...child} /><PracticeChoices {...child} /></>);
  expect(ui.text()).toBe('');
});

describe.each(['en', 'hi', 'gu', 'kn', 'mr', 'te'] as const)('%s on a compact screen', lang => {
  test.each([1, 1.15])('scale %s keeps choices reachable without text truncation', factor => {
    mockFactor = factor;
    jest.spyOn(Native, 'useWindowDimensions').mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.8 });
    const ui = render(<><ReadingFocus {...props} /><GrahaList {...props} /><PracticeChoices {...props} /></>, lang);
    ui.tap('kundali-choice-japam');
    expect(ui.root.root.findAllByType(Native.Text).every(t => !t.props.numberOfLines)).toBe(true);
    ui.tap('kundali-choice-open');
    expect(props.onEntry).toHaveBeenCalledWith(GRAHA_BEEJ_JAPA_ID.sun);
  });
});

describe.each(['gu', 'kn', 'mr', 'te'] as const)('regional chart readings in %s', lang => {

  test('the nine highlighted examples have their own titles, support, caution and next step', () => {
    for (const example of Object.values(readingExamples)) {
      for (const field of ['title', 'help', 'care', 'step'] as const) {
        const hi = example[`${field}Hi`];
        const translated = regionalLabel(lang, hi, example[`${field}En`]);
        expect(translated).toBeTruthy();
        expect(translated).not.toBe(hi);
      }
    }
  });

  test('the current chart shows the same readings, factors and basis as the explanation sheets', () => {
    for (const card of learningReadings(chart, at)) {
      const { graha, house, givesHi, givesEn, careHi, careEn, narrative } = card;
      const detail = render(<GrahaDetail {...props} graha={graha} />, lang);
      const bullets = regionalGrahaBullets(lang, graha, house, givesHi, givesEn, careHi, careEn)!;
      const example = readingExamples[graha];
      if (example.house !== house) {
        expect(detail.text()).toContain(bullets.gives[0]);
        expect(detail.text()).toContain(bullets.care[0]);
      }
      detail.tap('kundali-reading-full');
      const copy = regionalNarrative(lang, card, narrative!.leadHi, narrative!.leadEn)!;
      expect(detail.text()).toContain(copy.lead);
      expect(detail.text()).toContain(copy.tend);
      const reasons = render(<ReadingReasons {...props} graha={graha} />, lang).text();
      expect(reasons).toContain(regionalStrength(lang, graha, card.rashiIndex, card.strengthHi, card.strengthEn)!);
      for (const r of card.reasons) expect(reasons).toContain(regionalReason(lang, card, r)!);
      for (const node of card.basis) expect(reasons).toContain(regionalGrahaBasis(lang, node)!);
    }
  });
});
