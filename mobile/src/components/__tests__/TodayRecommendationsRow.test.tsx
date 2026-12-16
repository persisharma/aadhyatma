import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import TodayRecommendationsRow from '@/components/TodayRecommendationsRow';

let mockDimensions = { width: 375, height: 667, scale: 2, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => mockDimensions,
}));

const mockNavigate = jest.fn();
// Mutable so a single test can flip the reading language; read at render time
// (inside useGitaLanguage), so no jest-hoisting TDZ issue.
let mockLang: 'hi' | 'en' | 'gu' | 'kn' | 'mr' | 'te' = 'en';
const renderedFeatureCardProps: Array<{
  item: { key: string; titleEn: string; descEn: string };
  width: number;
  compact?: boolean;
  onPress: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
}> = [];
const entries = [
  {
    id: 'vishnu-sahasranama',
    nameHi: 'विष्णु सहस्रनाम',
    nameEn: 'Vishnu Sahasranama',
    sub: '4 sections',
    subEn: '4 sections',
    thumb: 'वि',
    category: 'stotram',
    status: 'active',
    hidden: false,
  },
  {
    id: 'vishnu-chalisa',
    nameHi: 'विष्णु चालीसा',
    nameEn: 'Vishnu Chalisa',
    sub: '40 Chaupai + 1 Doha',
    subEn: '40 Chaupai + 1 Doha',
    thumb: 'वि',
    category: 'chalisa',
    status: 'active',
    hidden: false,
  },
];
// Mutable so a test can switch the day from ordinary to a festival day. Named
// `mock*` because jest.mock() factories may only reach out-of-scope variables
// with that prefix (same reason as mockLang above).
let mockRecommendations: { entry: unknown; festivalHi?: string; festivalEn?: string }[] =
  entries.map((entry) => ({ entry }));
// दान-पुण्य FOR-TODAY card rides today's observances; empty by default so the
// ordinary-day strip is unchanged. A test flips it to a daan-covered rule.
let mockObservances: { rule: { id: string } }[] = [];

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));
jest.mock('@/panchang/usePanchang', () => ({
  usePanchangCalendarSystem: () => ['amanta'],
  useObservancesForDate: () => mockObservances,
}));
jest.mock('@/data/gita/language', () => ({
  useGitaLanguage: () => ({ lang: mockLang }),
}));
jest.mock('@/utils/useTodayKey', () => ({
  useTodayKey: () => '2026-07-23',
}));
jest.mock('@/data/discoveryMeta', () => ({
  getTodayRecommendationDetails: () => mockRecommendations,
}));
jest.mock('@/components/FeatureCard', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function MockFeatureCard(props: {
    item: { key: string; titleEn: string; descEn: string };
    width: number;
    compact?: boolean;
    onPress: () => void;
    onPressIn?: () => void;
    onPressOut?: () => void;
  }) {
    renderedFeatureCardProps.push(props);
    return React.createElement(View, {
      accessibilityLabel: `recommendation-${props.item.key}`,
      style: { width: props.width },
    });
  };
});

// Every tree is unmounted after its test. The row's hooks schedule real-timer
// work (`useTodayAbujh` scans the observance year on a setTimeout); an
// unmounted tree cancels it, a forgotten one lets it run after Jest has torn
// the environment down — where the engine's lazy `require()` of the bundled
// observance table fails the whole run.
const trees: TestRenderer.ReactTestRenderer[] = [];
function mountRow(horizontalGutter?: number): TestRenderer.ReactTestRenderer {
  const tree = TestRenderer.create(<TodayRecommendationsRow horizontalGutter={horizontalGutter} />);
  trees.push(tree);
  return tree;
}

describe('TodayRecommendationsRow', () => {
  afterEach(() => {
    act(() => {
      trees.splice(0).forEach((tree) => tree.unmount());
    });
  });

  beforeEach(() => {
    mockDimensions = { width: 375, height: 667, scale: 2, fontScale: 1 };
    renderedFeatureCardProps.length = 0;
    mockLang = 'en';
    mockRecommendations = entries.map((entry) => ({ entry }));
    mockObservances = [];
    mockNavigate.mockClear();
  });

  // Regression: the 'आज के लिए' eyebrow reused the Latin sectionLabel token
  // (Inter + 2.4 tracking + uppercase) verbatim, so in Hindi the tracking wedged
  // gaps between the Devanagari words and the missing Inter glyphs fell back to
  // the system face. It must route through pillTextStyle() instead.
  test('the आज के लिए eyebrow drops Latin tracking and uses the Devanagari serif in Hindi', () => {
    mockLang = 'hi';
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = mountRow();
    });
    const eyebrow = tree.root
      .findAllByType(Text)
      .find((node) => typeof node.props.children === 'string' && node.props.children.includes('आज के लिए'));
    expect(eyebrow).toBeTruthy();
    const style = StyleSheet.flatten(eyebrow!.props.style);
    expect(style.letterSpacing).toBe(0);
    expect(style.textTransform).toBe('none');
    expect(style.fontFamily).toBe('NotoSerifDevanagari_600SemiBold');
  });

  test('renders homepage recommendations with the compact card shell', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = mountRow();
    });

    const cards = tree.root
      .findAllByType(View)
      .filter((node) => node.props.accessibilityLabel?.startsWith('recommendation-'));
    // The row is exactly the engine's picks for the day — nothing is pinned.
    expect(cards).toHaveLength(2);
    expect(renderedFeatureCardProps.map((props) => props.width)).toEqual([196, 196]);
    // The FOR TODAY row is a name-only strip, not the taller DISCOVER
    // spotlight: every card must opt into `compact`.
    expect(renderedFeatureCardProps.every((props) => props.compact === true)).toBe(true);
    expect(renderedFeatureCardProps.map((props) => props.item.titleEn)).toEqual([
      'Vishnu Sahasranama',
      'Vishnu Chalisa',
    ]);
    expect(renderedFeatureCardProps.every((props) => props.item.descEn === 'Recommended for today')).toBe(true);
  });

  // गीता सार was pinned to the lead of this row until 11 Dec 2026. It now has a
  // permanent tile in the readings grid directly below, so pinning it here
  // showed the same door twice on one screen (design.md §18, §50).
  test('does not pin गीता सार into the row', () => {
    act(() => {
      mountRow();
    });
    expect(renderedFeatureCardProps.some((props) => props.item.key === 'gita-saar')).toBe(false);
  });

  // When the day's own logic picks गीता सार (Gita Jayanti names it), the card
  // stays exactly where the engine put it, once.
  test('keeps a गीता सार card the engine itself recommends', () => {
    mockRecommendations = [
      { entry: entries[0] },
      { entry: { id: 'gita-saar', nameHi: 'गीता सार', nameEn: 'Gita Saar', thumb: 'सा', category: 'granth', status: 'active', hidden: false } },
    ];
    act(() => {
      mountRow();
    });
    expect(renderedFeatureCardProps.map((p) => p.item.key)).toEqual(['vishnu-sahasranama', 'gita-saar']);
  });

  test('a festival card leads the row', () => {
    mockRecommendations = [
      { entry: entries[0], festivalHi: 'दीपावली', festivalEn: 'Diwali' },
      { entry: entries[1] },
    ];
    act(() => {
      mountRow();
    });
    expect(renderedFeatureCardProps.map((p) => p.item.titleEn)).toEqual(['Vishnu Sahasranama', 'Vishnu Chalisa']);
  });

  // "All" sits on the label's line and opens the Library from the Home stack.
  test.each([
    ['hi', 'सभी ›', 'सभी · पुस्तकालय'],
    ['en', 'All ›', 'All · Library'],
    ['gu', 'બધું ›', 'બધું · પુસ્તકાલય'],
    ['kn', 'ಎಲ್ಲಾ ›', 'ಎಲ್ಲಾ · ಗ್ರಂಥಾಲಯ'],
    ['mr', 'सर्व ›', 'सर्व · ग्रंथालय'],
    ['te', 'అన్నీ ›', 'అన్నీ · గ్రంథాలయం'],
  ] as const)('the All link opens the Library in %s', (lang, text, label) => {
    mockLang = lang;
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = mountRow();
    });
    const link = tree.root.findByProps({ testID: 'home-today-all' });
    expect(link.props.accessibilityRole).toBe('button');
    expect(link.props.accessibilityLabel).toBe(label);
    const copy = link.findByType(Text);
    expect([copy.props.children].flat().join('')).toBe(text);
    // Complete Indic marks need the listing leading; an unscaled line clips them.
    const type = StyleSheet.flatten(copy.props.style);
    expect(type.lineHeight).toBeGreaterThanOrEqual(Math.round(type.fontSize * 1.65));
    expect(type.letterSpacing).toBe(lang === 'en' ? 2.4 : 0);
    // Home's first-tap recovery needs the whole press lifecycle.
    expect(typeof link.props.onPressIn).toBe('function');
    expect(typeof link.props.onPressOut).toBe('function');
    act(() => {
      link.props.onPress();
    });
    expect(mockNavigate.mock.calls).toEqual([['ReadingLibrary']]);
  });

  // The link is a 44pt target, but the section must not grow for it: the header
  // row takes over the 12pt above the label and the card band slides up under
  // the row's lower half, so the cards stay where a bare label left them.
  test.each([
    [1, 0, 12.5],
    [3.12, 10.44, 1.56],
  ])('the 44pt All target adds no height at font scale %s', (fontScale, topGap, overlap) => {
    mockDimensions = { width: 375, height: 667, scale: 2, fontScale };
    mockLang = 'hi';
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = mountRow();
    });
    const link = tree.root.findByProps({ testID: 'home-today-all' });
    const linkStyle = StyleSheet.flatten(link.props.style({ pressed: false }));
    expect(linkStyle.minHeight).toBe(44);
    expect(linkStyle.minWidth).toBe(44);
    const views = tree.root.findAllByType(View);
    const header = views.find((node) => StyleSheet.flatten(node.props.style)?.zIndex === 1)!;
    expect(StyleSheet.flatten(header.props.style)).toMatchObject({ minHeight: 44, flexDirection: 'row' });
    // Only "All" takes touches from the band it overlaps; the rest still scrolls it.
    expect(header.props.pointerEvents).toBe('box-none');
    expect(header.findAllByProps({ testID: 'home-today-all' }).length).toBeGreaterThan(0);
    const band = tree.root.findByType(ScrollView);
    expect(StyleSheet.flatten(band.props.style).marginTop).toBeCloseTo(-overlap, 5);
    expect(StyleSheet.flatten(views[0].props.style).marginTop).toBeCloseTo(topGap, 5);
    // The band keeps its own 10pt drag padding above and below the cards.
    expect(StyleSheet.flatten(band.props.contentContainerStyle).paddingVertical).toBe(10);
  });

  test('enlarged text widens the recommendation without exceeding the phone gutter', () => {
    mockDimensions = { width: 375, height: 667, scale: 2, fontScale: 3.12 };
    act(() => { mountRow(); });
    for (const card of renderedFeatureCardProps) {
      expect(card.width).toBeGreaterThan(196);
      expect(card.width).toBe(375 - 32);
    }
  });

  test.each([16, 24])('keeps the full-bleed band and enlarged cards aligned to a %spt page gutter', (gutter) => {
    mockDimensions = { width: 375, height: 667, scale: 2, fontScale: 3.12 };
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => { tree = mountRow(gutter); });
    const band = tree.root.findByType(ScrollView);
    expect(StyleSheet.flatten(band.props.style).marginHorizontal).toBe(-gutter);
    expect(StyleSheet.flatten(band.props.contentContainerStyle).paddingHorizontal).toBe(gutter);
    expect(renderedFeatureCardProps.every((card) => card.width === 375 - 2 * gutter)).toBe(true);
  });

  // A festive reminder lands the user on Home, so the card that its message
  // named carries the occasion rather than the generic "Recommended for today"
  // line. Since the row went name-only, this attribution is no longer painted
  // on the card — it reaches the user through the card's accessibility label
  // and the festive toran above the row — but the row must still hand it to
  // FeatureCard, or both of those lose it too.
  test('a festival-day card carries the occasion instead of the generic line', () => {
    mockRecommendations = [
      { entry: entries[0], festivalHi: 'दीपावली', festivalEn: 'Diwali' },
      { entry: entries[1] },
    ];

    act(() => {
      mountRow();
    });

    expect(renderedFeatureCardProps.map((props) => props.item.descEn)).toEqual([
      'Today is Diwali',
      'Recommended for today',
    ]);
  });

  test('wires each card and the row for Home first-tap recovery', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = mountRow();
    });

    // Every card carries the full press lifecycle (onPress + the fallback pair),
    // not just onPress — the regression that made cards open on the second tap.
    expect(
      renderedFeatureCardProps.every(
        (props) =>
          typeof props.onPress === 'function' &&
          typeof props.onPressIn === 'function' &&
          typeof props.onPressOut === 'function'
      )
    ).toBe(true);

    // A horizontal swipe on the row must count as a scroll, not a tap.
    const row = tree.root.findByType(ScrollView);
    expect(typeof row.props.onScrollBeginDrag).toBe('function');
  });

  test('an ordinary day shows no दान-पुण्य FOR TODAY card', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = mountRow();
    });
    expect(tree.root.findAll((n) => n.props.testID === 'for-today-daan')).toHaveLength(0);
    expect(renderedFeatureCardProps.some((p) => p.item.key === 'daan-today')).toBe(false);
  });

  // On a day whose observance carries a daan occasion (PRD-26), the strip
  // appends a दान card that opens that day's journey. The festival cards still
  // lead; the daan card trails.
  test('a daan-covered observance appends a FOR TODAY daan card', () => {
    mockObservances = [{ rule: { id: 'makar-sankranti' } }];
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = mountRow();
    });
    expect(tree.root.findAll((n) => n.props.testID === 'for-today-daan').length).toBeGreaterThanOrEqual(1);
    const daanCards = renderedFeatureCardProps.filter((p) => p.item.key === 'daan-today');
    expect(daanCards).toHaveLength(1);
    expect(daanCards[0].compact).toBe(true);
    expect(daanCards[0].item.titleEn).toBe('Makar Sankranti daan');
  });
});
