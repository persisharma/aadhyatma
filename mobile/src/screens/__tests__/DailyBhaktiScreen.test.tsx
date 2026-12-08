import AsyncStorage from '@react-native-async-storage/async-storage';
import { BookmarksProvider } from '@/contexts/BookmarksContext';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, View as mockView } from 'react-native';
import { DevotionalHero, DevotionalFooter, DevotionalVerseBody } from '@/components/DevotionalFrame';
import { devotionalArtForVerse } from '@/data/devotionalShareArt';
import { meaningByLang } from '@/utils/localize';
import { findVerse } from '@/data/versePool';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
  impactAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve(null)),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({
    children,
    ...props
  }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({
    children,
    ...props
  }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));

// Pin the tab to a known verse (a reminder-tap deep link) so the rendered
// background is deterministic instead of following a random pool pick.
let mockDailyParams = { sourceId: 'bhagavad-gita', chapter: 1, verseIndex: 0 };
beforeEach(() => { mockDailyParams = { sourceId: 'bhagavad-gita', chapter: 1, verseIndex: 0 }; });
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
  useRoute: () => ({
    key: 'DailyBhaktiTab-test',
    name: 'DailyBhaktiTab',
    params: mockDailyParams,
  }),
}));

// The setup strip needs the notification provider; it has its own suite.
jest.mock('@/components/DailyBhaktiNudge', () => () => null);

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const { ShareProvider } = jest.requireActual<typeof import('@/utils/shareVerse')>(
  '@/utils/shareVerse'
);
const { default: DailyBhaktiScreen, dailySourceTarget } = jest.requireActual<typeof import('../DailyBhaktiScreen')>(
  '../DailyBhaktiScreen'
);

const gitaOpeningMeaningHi = 'धृतराष्ट्र बोले - हे संजय! धर्मभूमि कुरुक्षेत्र में युद्ध की इच्छा से इकट्ठे हुए मेरे और पाण्डु के पुत्रों ने भी क्या किया?';

test('Bhakti uses the same deity artwork, framed meaning and footer as export', () => {
  let tree: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<GitaLanguageProvider initialLang="hi"><ShareProvider><DailyBhaktiScreen /></ShareProvider></GitaLanguageProvider>); });
  const verse = findVerse('bhagavad-gita', 0, 1)!;
  const art = devotionalArtForVerse(verse);
  expect(tree!.root.findByType(DevotionalHero).props.art).toBe(art);
  expect(tree!.root.findByType(DevotionalFooter).props.art).toBe(art);
  expect(tree!.root.findByType(DevotionalVerseBody).props.meaning).toBe(gitaOpeningMeaningHi);
  expect(tree!.root.findByType(DevotionalVerseBody).props.verse).toBe(verse.textHi.map(l => l.replace(/।।1\.1।।$/, '।।')).join('\n'));
  expect(tree!.root.findByType(DevotionalVerseBody).props.verseRows).toEqual(verse.textHi.map(l => l.trim().replace(/।।1\.1।।$/, '।।')));
  expect(tree!.root.findByType(DevotionalVerseBody).props.verseStyle).toMatchObject({ fontSize: 23, lineHeight: 36 });
  expect(tree!.root.findAllByProps({ testID: 'devotional-meaning-frame' }).length).toBeGreaterThan(0);
  const strings = tree!.root.findAllByType(Text).map(n => n.props.children);
  expect(strings).not.toContain('Daily Verse');
  expect(strings).not.toContain('दैनिक भक्ति');
  // The नित्य साधना routine banner lives on Home only (Nov 2026); this page
  // must not dock it over the verse card.
  const flat = tree!.root.findAllByType(Text).map(n => [n.props.children].flat().join(''));
  expect(flat.some(t => t.includes('नित्य साधना') || t.includes('साधना पूर्ण'))).toBe(false);
  expect(tree!.root.findAll(n => typeof n.props.accessibilityLabel === 'string'
    && /साधना/.test(n.props.accessibilityLabel)).length).toBe(0);
  act(() => tree!.unmount());
});

test.each(['en', 'gu', 'kn'] as const)('renders the clean Gita meaning in %s', (lang) => {
  let tree: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(<GitaLanguageProvider initialLang={lang}><ShareProvider><DailyBhaktiScreen /></ShareProvider></GitaLanguageProvider>);
  });
  const english = findVerse('bhagavad-gita', 0, 1)!.meaningEn;
  expect(tree!.root.findByType(DevotionalVerseBody).props.meaning).toBe(meaningByLang(lang, gitaOpeningMeaningHi, english));
  act(() => tree!.unmount());
});

test('the language toggle re-languages the verse card in place', () => {
  let tree: TestRenderer.ReactTestRenderer | undefined;

  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang="hi">
        <ShareProvider>
          <DailyBhaktiScreen />
        </ShareProvider>
      </GitaLanguageProvider>
    );
  });

  const texts = () =>
    tree!.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));
  const toggle = (value: string) =>
    tree!.root.find((node) => node.props.testID === `lang-toggle-${value}` && !!node.props.onPress);

  expect(toggle('hi').props.accessibilityState).toEqual({ selected: true });
  expect(texts()).toContain('अर्थ');
  expect(texts()).not.toContain('Meaning');

  act(() => toggle('en').props.onPress());

  expect(toggle('en').props.accessibilityState).toEqual({ selected: true });
  expect(texts()).toContain('Meaning');
  expect(texts()).not.toContain('अर्थ');
  act(() => tree!.unmount());
});

test('the real Bhakti share button opens illustrated with both card styles and can cancel back to the same verse', async () => {
  let tree: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(<GitaLanguageProvider initialLang="hi"><ShareProvider><DailyBhaktiScreen /></ShareProvider></GitaLanguageProvider>); });
  const byLabel = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  const before = tree!.root.findByType(DevotionalVerseBody).props.verse;
  await act(async () => { byLabel('Share verse').props.onPress(); });
  expect(byLabel('Card style: Daily Bhakti card').props.accessibilityState.checked).toBe(true);
  act(() => byLabel('Card style: Current card').props.onPress());
  expect(byLabel('Change card style')).toBeDefined();
  expect(byLabel('Share to other apps')).toBeDefined();
  act(() => byLabel('Change card style').props.onPress());
  expect(byLabel('Card style: Current card')).toBeDefined();
  act(() => byLabel('Cancel').props.onPress());
  expect(tree!.root.findByType(DevotionalVerseBody).props.verse).toBe(before);
  expect(byLabel('Card style: Current card')).toBeUndefined();
  act(() => tree!.unmount());
});


test.each(['hi', 'en', 'gu', 'kn'] as const)('BG 2.47 has separate rows and one reference in %s', lang => {
  mockDailyParams = { sourceId: 'bhagavad-gita', chapter: 2, verseIndex: 46 };
  const open = jest.fn();
  let tree: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<GitaLanguageProvider initialLang={lang}><ShareProvider><DailyBhaktiScreen onOpenSource={open} /></ShareProvider></GitaLanguageProvider>); });
  const body = tree!.root.findByProps({ testID: 'devotional-share-verse' }).props.children as string;
  const source = tree!.root.findByProps({ testID: 'devotional-share-source' }).props.children as string;
  const link = tree!.root.findByProps({ testID: 'daily-bhakti-source-link' });
  expect(link.props.accessibilityRole).toBe('link');
  expect(source).toBe(link.props.accessibilityLabel + '\u00a0›');
  act(() => link.props.onPress());
  expect(open).toHaveBeenCalledWith({ screen: 'GitaReader', params: { chapter: 2, initialIndex: 46 } });
  expect(body.split('\n')).toHaveLength(2);
  expect(body).not.toContain('2.47');
  expect(source.match(/2\.47/g)).toHaveLength(1);
  expect(tree!.root.findByProps({ testID: 'devotional-share-verse' }).props.numberOfLines).toBeUndefined();
  act(() => tree!.unmount());
});

test('citation routes use exact chapterless and sparse identities and fail closed', () => {
  expect(dailySourceTarget({ sourceId: 'lingashtakam', verseIndex: 3 })).toEqual({
    screen: 'AshtakamReader', params: { ashtakamId: 'lingashtakam', initialIndex: 3 },
  });
  expect(dailySourceTarget({ sourceId: 'srimad-bhagavatam', chapter: 4, verseIndex: 1 })).toEqual({
    screen: 'BhagavatamReader', params: { chapter: 4, initialIndex: 1 },
  });
  expect(dailySourceTarget({ sourceId: 'unknown', verseIndex: 0 })).toBeNull();
  expect(dailySourceTarget({ sourceId: 'bhagavad-gita', verseIndex: 46 })).toBeNull();
  expect(dailySourceTarget({ sourceId: 'lingashtakam', verseIndex: 90 })).toBeNull();
});

test.each(['{}', '[]'])('Daily Bhakti heart uses the validated bookmark store (%s)', async raw => {
  const key = '@vedansh/bookmarks';
  await AsyncStorage.setItem(key, raw);
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(<BookmarksProvider><GitaLanguageProvider initialLang="en"><ShareProvider>
    <DailyBhaktiScreen /></ShareProvider></GitaLanguageProvider></BookmarksProvider>); });
  const heart = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  try {
    await act(async () => heart('Add bookmark').props.onPress());
    if (raw === '[]') {
      expect(JSON.parse((await AsyncStorage.getItem(key))!)).toHaveLength(1);
      await act(async () => heart('Remove bookmark').props.onPress());
    }
    expect(await AsyncStorage.getItem(key)).toBe(raw);
  } finally { act(() => tree.unmount()); }
});
