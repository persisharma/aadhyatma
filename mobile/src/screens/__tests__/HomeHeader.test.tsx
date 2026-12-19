import React, { createElement as mockElement } from 'react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Image, StyleSheet, Text, View as mockView } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { useNavigation } from '@react-navigation/native';
import { GitaLanguageProvider } from '@/data/gita/language';
import { savedVersesTitle } from '@/data/wishlistCopy';
import { ThemeProvider } from '@/theme/ThemeContext';
import HomeJyotishRow from '@/components/home/HomeJyotishRow';
import motif from '@assets/decorations/rashifal-motif/manifest.json';
import HomeScreen from '../HomeScreen';
import FeatureCard from '@/components/FeatureCard';
import { regionalLabel } from '@/utils/regionalLabels';
import { regionalText } from '@/utils/regionalProse';
import { scriptBodyFont } from '@/utils/langType';
import { fontFamilies } from '@/theme/typography';

// Home's below-the-fold lazy children aren't part of the header contract.
jest.mock('react', () => ({ ...jest.requireActual('react'), lazy: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: jest.fn(),
  useScrollToTop: jest.fn(),
  useIsFocused: () => true,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: mockView,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@/components/tour/tourTargets', () => ({
  useTourTarget: jest.fn(),
}));
jest.mock('@/panchang/usePanchang', () => ({
  useObservancesForDate: () => [],
  usePanchangCalendarSystem: () => ['purnimanta'],
}));
jest.mock('@/components/TodayStrip', () => () => mockElement(mockView, { testID: 'home-today-card' }));
const mockRoster = { hydrated: true, error: false, roster: { people: [] as object[] } };
jest.mock('@/panchang/useKundali', () => ({ useBirthProfileRoster: () => mockRoster }));
jest.mock('@/components/RoutineBanner', () => () => null);

type HomeProps = React.ComponentProps<typeof HomeScreen>;

const languages = [
  ['hi', 'आज का राशिफल'],
  ['en', 'Daily Rashifal'],
  ['gu', 'આજનું રાશિફળ'],
  ['kn', 'ಇಂದಿನ ರಾಶಿಫಲ'],
  ['mr', 'आजचे राशिफळ'],
  ['te', 'నేటి రాశిఫలం'],
] as const;

it('ships the transparent Rashifal WebP and pins its artwork hashes and budget', () => {
  const directory = resolve(__dirname, '../../../assets/decorations/rashifal-motif');
  const asset = readFileSync(resolve(directory, motif.asset.file));
  const master = readFileSync(resolve(directory, motif.master.file));
  const sha256 = (file: Buffer) => createHash('sha256').update(file).digest('hex');
  expect(asset.length).toBe(motif.asset.bytes);
  expect(asset.length).toBeLessThan(40000);
  expect(sha256(asset)).toBe(motif.asset.sha256);
  expect(sha256(master)).toBe(motif.master.sha256);
  expect(asset.toString('ascii', 8, 16)).toBe('WEBPVP8X');
  expect(asset[20] & 0x10).toBe(0x10); // WebP canvas alpha flag
  expect([asset.readUIntLE(24, 3) + 1, asset.readUIntLE(27, 3) + 1]).toEqual(motif.asset.dimensions);
});

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));

beforeEach(() => {
  mockRoster.roster.people = [];
  mockRoster.hydrated = true;
  mockRoster.error = false;
});

it.each(languages)('opens Home header destinations and Saved Verses in %s', async (lang, title) => {
  const navigate = jest.fn();
  const navigateTab = jest.fn();
  jest.mocked(useNavigation).mockReturnValue({ navigate: navigateTab });
  let page!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    page = TestRenderer.create(
      <ThemeProvider>
        <GitaLanguageProvider initialLang={lang}>
          <HomeScreen navigation={{ navigate } as unknown as HomeProps['navigation']} route={{ name: 'Home', key: 'home' }} />
        </GitaLanguageProvider>
      </ThemeProvider>,
    );
  });

  try {
    const controls = page.root.findAll(node => typeof node.props.onPress === 'function');
    const settings = controls.find(node => node.props.testID === 'home-settings');
    const search = controls.find(node => node.props.testID === 'home-search');
    const rashifal = controls.find(node => node.props.testID === 'home-rashifal');
    const wishlist = controls.find(node => node.props.testID === 'home-wishlist');
    expect(settings).toBeDefined();
    expect(search).toBeDefined();
    expect(wishlist?.findByType(Text).props.children).toBe(savedVersesTitle[lang]);
    expect(StyleSheet.flatten(wishlist?.props.style({ pressed: false })).minHeight).toBe(44);
    expect(rashifal?.props.accessibilityLabel).toBe(title);
    const kundali = controls.find(node => node.props.testID === 'home-kundali')!;
    const all = controls.find(node => node.props.testID === 'home-jyotish')!;
    const order = [...new Set(page.root.findAll(node => typeof node.props.testID === 'string').map(node => node.props.testID))];
    expect(order.slice(order.indexOf('home-today-card'), order.indexOf('home-jyotish') + 1))
      .toEqual(['home-today-card', 'home-rashifal', 'home-kundali', 'home-jyotish']);
    for (const tile of [rashifal!, kundali, all]) {
      expect(tile.findByType(Text).props.children).toBe(tile.props.accessibilityLabel);
      expect(StyleSheet.flatten(tile.findByType(Image).props.style).height).toBe(70);
    }
    if (lang === 'hi') {
      expect(kundali.props.accessibilityLabel).toBe('कुंडली बनाएँ');
      expect(all.props.accessibilityLabel).toBe('सभी ज्योतिष सेवाएँ');
    }
    expect(controls.some(node => node.props.accessibilityLabel === 'Search verses, sections, and mantras')).toBe(false);

    act(() => {
      settings?.props.onPress();
      search?.props.onPress();
      rashifal?.props.onPress();
      kundali.props.onPress();
      all.props.onPress();
      wishlist?.props.onPress();
    });
    expect(navigateTab).toHaveBeenCalledWith('MoreTab', { screen: 'MoreHome', params: undefined, initial: false });
    expect(navigateTab).toHaveBeenCalledWith('PanchangTab', { screen: 'Kundali', params: undefined, initial: false });
    expect(navigateTab).toHaveBeenCalledWith('PanchangTab', { screen: 'PanchangHome', params: { initialTab: 'jyotish' }, initial: false });
    expect(navigate.mock.calls).toEqual([['Search'], ['Rashifal'], ['Wishlist']]);
  } finally {
    act(() => page.unmount());
  }
});

it('keeps all tools reachable with enlarged text and reflects roster changes without exposing birth details', async () => {
  const onAll = jest.fn();
  const actions = { onAll, onKundali: jest.fn(), onRashifal: jest.fn() };
  const render = () => (
    <ThemeProvider>
      <GitaLanguageProvider initialLang="hi">
        <HomeJyotishRow width={358} largeText launcherHeight={109} {...actions} />
      </GitaLanguageProvider>
    </ThemeProvider>
  );
  let page!: TestRenderer.ReactTestRenderer;
  mockRoster.hydrated = false;
  await act(async () => { page = TestRenderer.create(render()); });
  const label = () => page.root.findByProps({ testID: 'home-kundali' }).props.accessibilityLabel;
  try {
    expect(label()).toBe('कुंडली');
    mockRoster.hydrated = true;
    mockRoster.roster.people = [{ name: 'Private', date: '1992-08-14' }];
    act(() => page.update(render()));
    expect(label()).toBe('कुंडली देखें');
    expect(JSON.stringify(page.toJSON())).not.toMatch(/Private|1992-08-14/);
    const images = page.root.findAllByType(Image);
    expect(images).toHaveLength(2);
    expect(images[0].props.style).toMatchObject({ width: 172, height: 107 });
    act(() => page.root.findByProps({ testID: 'home-jyotish' }).props.onPress());
    expect(onAll).toHaveBeenCalledTimes(1);
    mockRoster.error = true;
    act(() => page.update(render()));
    expect(label()).toBe('कुंडली');
    mockRoster.error = false;
    mockRoster.roster.people = [];
    act(() => page.update(render()));
    expect(label()).toBe('कुंडली बनाएँ');
  } finally {
    act(() => page.unmount());
  }
});

it.each(languages)('shows the title, explanation and action for every Explore more card in %s', async lang => {
  jest.mocked(useNavigation).mockReturnValue({ navigate: jest.fn() });
  let page!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    page = TestRenderer.create(
      <ThemeProvider>
        <GitaLanguageProvider initialLang={lang}>
          <HomeScreen navigation={{ navigate: jest.fn() } as unknown as HomeProps['navigation']} route={{ name: 'Home', key: 'home' }} />
        </GitaLanguageProvider>
      </ThemeProvider>
    );
  });
  try {
    const cards = page.root.findAllByType(FeatureCard).filter(card => card.props.testID?.startsWith('home-discover-'));
    expect(cards).toHaveLength(9);
    for (const card of cards) {
      const { item } = card.props;
      const elements = card.findAllByType(Text);
      for (const field of ['title', 'desc', 'cta']) {
        const hi = item[field + 'Hi'];
        const en = item[field + 'En'];
        const label = lang === 'hi' ? hi : lang === 'en' ? en
          : regionalLabel(lang, hi, en) ?? regionalText(lang, hi, en);
        if (!label) throw new Error(`Missing ${lang} translation for ${en}`);
        const text = elements.find(element => element.props.children === label);
        expect(text).toBeDefined();
        if (field !== 'title' && lang !== 'en' && lang !== 'hi') {
          expect(text!.props.numberOfLines).toBeUndefined();
          const style = StyleSheet.flatten(text!.props.style);
          expect(style.fontFamily).toBe(scriptBodyFont(lang, fontFamilies.devanagari));
          expect(style.fontStyle).toBe('normal');
        }
      }
    }
  } finally {
    await act(async () => page.unmount());
  }
});
