import React from 'react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Image, StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { useNavigation } from '@react-navigation/native';
import { GitaLanguageProvider } from '@/data/gita/language';
import { savedVersesTitle } from '@/data/wishlistCopy';
import { ThemeProvider } from '@/theme/ThemeContext';
import { lightColors } from '@/theme/colors';
import { elevation } from '@/theme/elevation';
import { radii } from '@/theme/spacing';
import motif from '@assets/decorations/rashifal-motif/manifest.json';
import HomeScreen from '../HomeScreen';

// Home's below-the-fold lazy children aren't part of the header contract.
jest.mock('react', () => ({ ...jest.requireActual('react'), lazy: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: jest.fn(),
  useIsFocused: () => true,
  useScrollToTop: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@/components/tour/tourTargets', () => ({
  useTourTarget: jest.fn(),
}));
jest.mock('@/panchang/usePanchang', () => ({
  useObservancesForDate: () => [],
  usePanchangCalendarSystem: () => ['purnimanta'],
}));
jest.mock('@/components/TodayStrip', () => () => null);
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
    const bannerCopy = rashifal?.findAllByType(Text).find(node => node.props.children === title);
    expect(bannerCopy).toBeDefined();
    expect(bannerCopy?.props.numberOfLines).toBeUndefined();
    // The banner wears the shared active-card shell (gradient, warm border,
    // raised shadow) like the Today strip and FOR TODAY cards beside it, not a
    // flat parchment fill.
    const shell = StyleSheet.flatten(rashifal?.props.style({ pressed: false }));
    expect(shell).toMatchObject({
      ...elevation.raised,
      borderColor: lightColors.cardActiveBorder,
      backgroundColor: lightColors.cardActiveFrom,
      borderRadius: radii.lg,
      minHeight: 48,
    });
    expect(shell.overflow).toBeUndefined(); // clipping would cut the iOS shadow
    const wash = rashifal?.findAll(node => Array.isArray(node.props.colors))[0];
    expect(wash?.props.colors).toEqual([lightColors.cardActiveFrom, lightColors.cardActiveTo]);
    expect(StyleSheet.flatten(wash?.props.style).borderRadius).toBe(radii.lg);
    const sun = rashifal?.findByType(Image);
    expect(StyleSheet.flatten(sun?.props.style)).toEqual({ width: 30, height: 30 });
    const tile = rashifal?.findAll(node => StyleSheet.flatten(node.props.style)?.backgroundColor === lightColors.saffronTint)[0];
    expect(StyleSheet.flatten(tile?.props.style)).toMatchObject({ width: 34, height: 34, borderRadius: radii.md });
    expect(tile?.findAllByType(Image)).toHaveLength(1);
    expect(controls.some(node => node.props.accessibilityLabel === 'Search verses, sections, and mantras')).toBe(false);

    act(() => {
      settings?.props.onPress();
      search?.props.onPress();
      rashifal?.props.onPress();
      wishlist?.props.onPress();
    });
    expect(navigateTab).toHaveBeenCalledWith('MoreTab', { screen: 'MoreHome', params: undefined, initial: false });
    expect(navigate.mock.calls).toEqual([['Search'], ['Rashifal'], ['Wishlist']]);
  } finally {
    act(() => page.unmount());
  }
});
