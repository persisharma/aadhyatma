import React, { useState } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import * as Native from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { computeGocharSnapshot } from '@/panchang/gochar';
import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { computeKundali, GRAHA_NAMES_EN, GRAHA_ORDER, RASHI_NAMES_EN, RASHI_NAMES_WESTERN } from '@/panchang/kundali';
import { learningReadings } from '@/panchang/kundaliLearning';
import { wholeSignView, type ChartOrigin } from '@/panchang/kundaliViews';
import { KundaliChartViews } from '../KundaliChartViews';

const at = new Date('2026-12-16T18:30:00Z'); // 17 December IST
const adult = syntheticLearningChart(true, at);
const child = syntheticLearningChart(false, at);
const onReading = jest.fn();
const onTransit = jest.fn();
const onGochar = jest.fn();
const onReference = jest.fn();
let mockFactor = 1;
jest.mock('@/contexts/FontScaleContext', () => ({ useFontScale: () => ({ factor: mockFactor }) }));

function Host({ chart }: { chart: typeof adult }) {
  const [origin, onOrigin] = useState<ChartOrigin>('lagna');
  const [layout, onLayout] = useState<'north' | 'south' | 'list'>('north');
  const [overlay, onOverlay] = useState(false);
  const [house, onHouse] = useState<number | null>(null);
  const [focused, setFocused] = useState(true);
  const [restore, setRestore] = useState<number | null>(null);
  return <>
    <KundaliChartViews {...{ chart, at, origin, onOrigin, layout, onLayout, overlay, onOverlay,
      house, onHouse, onGochar, onReading, focused }} onReference={graha => {
        setFocused(false);
        onReference(graha);
      }} onTransit={(graha, from) => {
        setRestore(from ?? null);
        onTransit(graha, from);
      }} />
    <Native.Pressable testID="return-reference" onPress={() => setFocused(true)} />
    <Native.Pressable testID="return-transit" onPress={() => onHouse(restore)} />
  </>;
}

let tree: TestRenderer.ReactTestRenderer;
function render(chart = adult, lang: Lang = 'en') {
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 16, left: 0 }}>
        <GitaLanguageProvider initialLang={lang}><Host chart={chart} /></GitaLanguageProvider>
      </SafeAreaInsetsContext.Provider>
    );
  });
}
const byId = (testID: string) => tree.root.findByProps({ testID });
const tap = (id: string) => act(() => byId(id).props.onPress());
const label = (id: string) => byId(id).props.accessibilityLabel;
const tapLabel = (accessibilityLabel: string) => act(() => tree.root.findByProps({ accessibilityLabel }).props.onPress());
const text = () => JSON.stringify(tree.toJSON());
afterEach(() => {
  act(() => tree?.unmount());
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockFactor = 1;
});

const glanceIds = (id = 'kundali-glance') => byId(id)
  .findAll(node => typeof node.props.onPress === 'function' && node.props.testID?.startsWith('kundali-glance-birth-'))
  .map(node => node.props.testID.replace('kundali-glance-birth-', ''));

test('matches the approved Signals groups, opens every reading and keeps all planets in house order', () => {
  const sample = computeKundali({ date: new Date('1961-06-22T05:47:00+05:30'), latitude: 23.1765,
    longitude: 75.7885, timezone: 'Asia/Kolkata' });
  render(sample, 'hi');
  expect(glanceIds('kundali-glance-care')).toEqual(['sun', 'jupiter']);
  expect(glanceIds('kundali-glance-mixed')).toEqual(['mercury', 'mars', 'saturn', 'ketu']);
  expect(glanceIds('kundali-glance-supportive')).toEqual(['rahu', 'moon', 'venus']);
  expect(label('kundali-house-1')).toContain('◆ ध्यान दें · सूर्य');
  for (const g of GRAHA_ORDER) {
    tap('kundali-glance-birth-' + g);
    expect(onReading).toHaveBeenLastCalledWith(g);
  }
  tap('kundali-glance-houses');
  expect(glanceIds()).toEqual(['sun', 'mercury', 'mars', 'rahu', 'moon', 'jupiter', 'saturn', 'ketu', 'venus']);
  expect(label('kundali-house-1')).not.toContain('◆');
  expect(onReference).not.toHaveBeenCalled();
});

test('no empty care row and no personal indicators for a child', () => {
  const noCare = computeKundali({ date: new Date('1984-04-13T12:00:00+05:30'), latitude: 34.0837,
    longitude: 74.7973, timezone: 'Asia/Kolkata' });
  render(noCare);
  expect(glanceIds()).toHaveLength(9);
  expect(text()).not.toContain('kundali-glance-care');
  act(() => tree.unmount());
  render(child);
  expect(text()).not.toContain('kundali-glance-signals');
  expect(text()).not.toContain('◆');
  tap('kundali-glance-birth-mars');
  expect(onReference).toHaveBeenCalledWith('mars');
  expect(onReading).not.toHaveBeenCalled();
});

test('the summary follows every origin and layout with separate current positions and natal signals', () => {
  render();
  const natal = learningReadings(adult, at);
  const transits = computeGocharSnapshot(adult, at).transits;
  for (const origin of ['lagna', 'moon', 'sun'] as const) {
    tap('kundali-origin-' + origin);
    const view = wholeSignView(adult, origin);
    const ordered = view.placements.slice().sort((a, b) => a.house - b.house);
    for (const layout of ['picture', 'south', 'topics']) {
      tap('kundali-view-' + layout);
      tap('kundali-glance-signals');
      for (const card of natal) {
        expect(glanceIds('kundali-glance-' + card.tone)).toContain(card.graha);
      }
      tap('kundali-glance-houses');
      expect(glanceIds()).toEqual(ordered.map(p => p.graha));
      expect(tree.root.findAllByProps({ testID: 'kundali-glance-transit-sun' })).toHaveLength(0);
      tap('kundali-gochar-overlay');
      for (const p of ordered) {
        expect(label('kundali-glance-birth-' + p.graha)).toBe(
          ['Birth', GRAHA_NAMES_EN[p.graha], 'House ' + p.house, RASHI_NAMES_EN[p.rashiIndex]].join(', '));
      }
      for (const t of transits) {
        const house = view.houses.indexOf(t.transitRashiIndex) + 1;
        expect(label('kundali-glance-transit-' + t.graha)).toContain(
          ['17 Dec 2026 · 06:00 IST', GRAHA_NAMES_EN[t.graha], 'House ' + house, RASHI_NAMES_EN[t.transitRashiIndex]].join(', '));
      }
      tap('kundali-glance-transit-moon');
      expect(onTransit).toHaveBeenLastCalledWith('moon', undefined);
      expect(byId('kundali-glance-houses').props.accessibilityState.selected).toBe(true);
      tap('kundali-gochar-overlay');
    }
  }
});

test('List cards match both diagrams and keep transit names separate across origin and Sudarshan changes', () => {
  render();
  tap('kundali-glance-houses');
  for (const origin of ['lagna', 'moon', 'sun'] as const) {
    tap('kundali-origin-' + origin);
    const view = wholeSignView(adult, origin);
    const snapshot = computeGocharSnapshot(adult, at);
    for (const overlay of [false, true]) {
      if (overlay) tap('kundali-gochar-overlay');
      tap('kundali-view-picture');
      const labels = view.houses.map((_, i) => label('kundali-house-' + (i + 1)));
      tap('kundali-view-south');
      labels.forEach((expected, i) => expect(label('kundali-house-' + (i + 1))).toBe(expected));
      tap('kundali-view-topics');
      view.houses.forEach((sign, i) => {
        const id = 'kundali-house-topic-' + (i + 1);
        expect(label(id)).toBe(labels[i]);
        const texts = byId(id).findAllByType(Native.Text)
          .map(node => React.Children.toArray(node.props.children).join(''));
        const natal = adult.grahas.filter(g => g.rashiIndex === sign).map(g => GRAHA_NAMES_EN[g.graha]);
        const today = snapshot.transits.filter(g => g.transitRashiIndex === sign).map(g => GRAHA_NAMES_EN[g.graha]);
        expect(texts).toContain(String(i + 1));
        expect(texts).toContain(RASHI_NAMES_EN[sign] + ' · ' + RASHI_NAMES_WESTERN[sign]);
        expect(texts.filter(t => Object.values(GRAHA_NAMES_EN).includes(t))).toEqual(natal);
        expect(texts.includes('—')).toBe(!natal.length);
        expect(texts.filter(t => t.startsWith('+ '))).toEqual(overlay && today.length ? ['+ ' + today.join(', ')] : []);
      });
    }
    const before = label('kundali-house-topic-1');
    tap('kundali-chakra');
    tap('kundali-chakra-list');
    tap('kundali-compare-sun-4');
    tapLabel('Close Kundali explanation');
    expect(label('kundali-house-topic-1')).toBe(before);
    expect(byId('kundali-view-topics').props.accessibilityState.selected).toBe(true);
    expect(byId('kundali-gochar-overlay').props.accessibilityState.checked).toBe(true);
    tap('kundali-gochar-overlay');
  }
});

test('switches whole-sign origins in both diagrams and the accessible list, preserving natal positions', () => {
  const before = JSON.stringify(adult);
  render();
  expect(byId('kundali-view-picture').props.accessibilityState.selected).toBe(true);
  expect(label('kundali-house-1')).toMatch(/Kanya.*Virgo.*Ketu/);
  tap('kundali-origin-moon');
  expect(label('kundali-house-1')).toMatch(/Meena.*Pisces.*Moon, Rahu/);
  tap('kundali-view-south');
  expect(byId('south-indian-chart')).toBeTruthy();
  expect(label('kundali-house-1')).toMatch(/Meena.*Pisces.*Moon, Rahu/);
  tap('kundali-chart-help');
  expect(text()).toContain('count clockwise');
  tapLabel('Done with Kundali explanation');
  tap('kundali-origin-sun');
  tap('kundali-view-topics');
  expect(label('kundali-house-topic-1')).toMatch(/Scorpio.*Sun, Mercury/);
  tap('kundali-house-topic-1');
  tap('kundali-birth-sun');
  expect(text()).toContain('5°00′');
  expect(text()).toContain('Birth Lagna');
  expect(text()).toContain('House 3');
  tap('kundali-why-sun');
  expect(text()).toContain('Basis');
  tapLabel('Back in Kundali explanation');
  expect(text()).toContain('House 1 · you yourself');
  expect(JSON.stringify(adult)).toBe(before);
});

test('ruler follows selected origin and a child has no personal reading', () => {
  render(child);
  tap('kundali-origin-moon');
  tap('kundali-house-2'); // Aries, Mars in Cancer
  expect(text()).toContain('Empty houses are normal');
  tapLabel('Follow house ruler Mars');
  expect(text()).toContain('House 5');
  expect(text()).toContain('House 11');
  expect(text()).not.toContain('kundali-reading-mars');
  tapLabel('Back in Kundali explanation');
  expect(text()).toContain('House 2 · family and savings');
});

test('only the overlay shows the dated IST transits, and hands off after closing house details', () => {
  render();
  tap('kundali-origin-moon');
  expect(text()).not.toContain('06:00 IST');
  tap('kundali-gochar-overlay');
  expect(text()).toContain('17 Dec 2026 · 06:00 IST');
  const sun = computeGocharSnapshot(adult, at).transits.find(t => t.graha === 'sun')!;
  const cell = 'kundali-house-' + sun.houseFromMoon;
  expect(label(cell)).toMatch(/Gochar.*Sun/);
  tap(cell);
  tap('kundali-transit-sun');
  if (Native.Platform.OS === 'ios') {
    const modal = tree.root.findByType(Native.Modal);
    expect(modal.props.visible).toBe(false);
    expect(onTransit).not.toHaveBeenCalled();
    act(() => modal.props.onDismiss());
  }
  expect(onTransit).toHaveBeenCalledWith('sun', sun.houseFromMoon);
  expect(tree.root.findAllByType(Native.Modal)).toHaveLength(0);
  tap('return-transit');
  tap('kundali-see-transits');
  expect(onGochar).toHaveBeenCalledWith(true);
  tap('kundali-explore-gochar');
  expect(onGochar).toHaveBeenLastCalledWith();
  expect(tree.root.findAllByType(Native.Modal)).toHaveLength(0);
});

test('Sudarshan compares the same house across three origins, with all twelve available as text', () => {
  render();
  tap('kundali-chakra');
  tap('kundali-chakra-house-2');
  expect(label('kundali-compare-lagna-2')).toContain('Libra');
  expect(label('kundali-compare-moon-2')).toContain('Aries');
  expect(label('kundali-compare-sun-2')).toContain('Sagittarius');
  tap('kundali-chakra-list');
  for (let h = 1; h <= 12; h++) {
    for (const origin of ['lagna', 'moon', 'sun']) expect(byId('kundali-compare-' + origin + '-' + h)).toBeTruthy();
  }
  tap('kundali-compare-moon-1');
  expect(text()).toContain('House 1 · you yourself');
  tapLabel('Back in Kundali explanation');
  expect(byId('kundali-compare-moon-12')).toBeTruthy();
  tap('kundali-compare-sun-2');
  tapLabel('Close Kundali explanation');
  expect(tree.root.findAllByType(Native.Modal)).toHaveLength(0);
});

test('coincident origins stay separately labelled for every house on the wheel and in text', () => {
  const chart = { ...adult, grahas: adult.grahas.map(p => p.graha === 'sun'
    ? { ...p, rashiIndex: 11, siderealLongitude: 335, house: 7 } : p) };
  render(chart);
  tap('kundali-chakra');
  for (let h = 1; h <= 12; h++) {
    const sector = label('kundali-chakra-house-' + h);
    expect(sector.split('Chandra · ')[1].split(' · Surya')[0]).toEqual(sector.split('Surya · ')[1]);
  }
  tap('kundali-chakra-list');
  for (let h = 1; h <= 12; h++) {
    expect(label('kundali-compare-sun-' + h)).toBe(label('kundali-compare-moon-' + h).replace('Chandra', 'Surya'));
  }
});

test('reference opens for the natal graha in a rotated view without leaving a modal behind', () => {
  render(child);
  tap('kundali-origin-sun');
  tap('kundali-house-1');
  tap('kundali-birth-mercury');
  tap('kundali-chart-reference');
  expect(onReference).toHaveBeenCalledWith('mercury');
  expect(tree.root.findAllByType(Native.Modal)).toHaveLength(0);
  tap('return-reference');
  expect(byId('kundali-planet-house')).toBeTruthy();
  tapLabel('Back in Kundali explanation');
  expect(byId('kundali-birth-mercury')).toBeTruthy();
});

test('Back from a reference retains the Sudarshan selection and text mode', () => {
  render();
  tap('kundali-chakra');
  tap('kundali-chakra-house-2');
  tap('kundali-chakra-list');
  tap('kundali-compare-moon-1');
  tap('kundali-birth-moon');
  tap('kundali-chart-reference');
  tap('return-reference');
  tapLabel('Back in Kundali explanation');
  tapLabel('Back in Kundali explanation');
  expect(byId('kundali-compare-sun-12')).toBeTruthy();
  tap('kundali-chakra-wheel');
  expect(byId('kundali-compare-moon-2')).toBeTruthy();
});

test('Back from a transit in a nested house preserves the planet trail', () => {
  render();
  tap('kundali-gochar-overlay');
  tap('kundali-house-11');
  tap('kundali-birth-mars');
  tap('kundali-planet-house');
  tap('kundali-transit-ketu');
  if (Native.Platform.OS === 'ios') act(() => tree.root.findByType(Native.Modal).props.onDismiss());
  tap('return-transit');
  tapLabel('Back in Kundali explanation');
  expect(byId('kundali-planet-house')).toBeTruthy();
});

describe.each(['en', 'hi', 'gu', 'kn', 'mr', 'te'] as const)('%s', lang => {
  test.each([1, 1.15])('scale %s has a full text path on compact displays', factor => {
    mockFactor = factor;
    jest.spyOn(Native, 'useWindowDimensions').mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.8 });
    render(adult, lang);
    tap('kundali-view-topics');
    tap('kundali-gochar-overlay');
    for (let h = 1; h <= 12; h++) expect(label('kundali-house-topic-' + h)).toBeTruthy();
    tap('kundali-house-topic-1');
    expect(tree.root.findAllByType(Native.Text).every(node => node.props.numberOfLines === undefined)).toBe(true);
  });
});

test('Android draws chart labels outside the SVG, preserving the full native house targets', () => {
  jest.replaceProperty(Native.Platform, 'OS', 'android');
  render();
  const labels = (id: string) => byId(id).findAllByType(Native.Text).map(node => node.props.children);
  const layer = byId('kundali-diagram-labels');
  expect(layer.props.pointerEvents).toBe('none');
  expect(layer.props.importantForAccessibility).toBe('no-hide-descendants');
  const measure = (width: number) => act(() => layer.props.onLayout({ nativeEvent: { layout: { width } } }));
  const size = () => Native.StyleSheet.flatten(layer.findAllByType(Native.Text)[0].props.style).fontSize;
  measure(320);
  const initial = size();
  measure(400);
  expect(size()).toBeCloseTo(initial * 1.25);
  expect(labels('kundali-diagram-labels')).toHaveLength(24);
  expect(labels('kundali-diagram-labels')).toContain('1 Kanya');
  expect(label('kundali-house-1')).toMatch(/Kanya.*Virgo.*Ketu/);
  tap('kundali-gochar-overlay');
  expect(labels('kundali-diagram-labels').some(value => String(value).startsWith('+ '))).toBe(true);
  tap('kundali-view-south');
  expect(labels('kundali-diagram-labels')).toContain('1 · Kanya');
  tap('kundali-chakra');
  expect(labels('kundali-wheel-labels')).toHaveLength(50);
  tap('kundali-chakra-house-4');
  expect(labels('kundali-wheel-labels').at(-1)).toEqual('4');
  expect(byId('kundali-compare-moon-4')).toBeTruthy();
});
