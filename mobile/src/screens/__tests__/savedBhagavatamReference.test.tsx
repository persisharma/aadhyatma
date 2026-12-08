import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContext } from '@react-navigation/native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { BookmarksProvider } from '@/contexts/BookmarksContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ShareProvider } from '@/utils/shareVerse';
import { contentByLang } from '@/utils/localize';
import GitaVersePage from '@/components/GitaVersePage';
import GitaReaderScreen from '../GitaReaderScreen';
import WishlistScreen from '../WishlistScreen';

const navigate = jest.fn();
const navigation = { navigate, goBack: jest.fn(), isFocused: () => true, addListener: () => () => {} } as never;

const reader = (chapter: number, initialIndex: number) => (
  <GitaReaderScreen navigation={navigation} route={{
    key: 'reader', name: 'BhagavatamReader', params: { chapter, initialIndex },
  }} />
);

let tree: TestRenderer.ReactTestRenderer;
async function open(screen: React.ReactElement, lang: Lang) {
  await act(async () => {
    tree = TestRenderer.create(
      <NavigationContext.Provider value={navigation}>
        <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 16, left: 0, right: 0 }}>
          <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}>
            <ReadingProgressProvider><BookmarksProvider><ShareProvider>
              {screen}
            </ShareProvider></BookmarksProvider></ReadingProgressProvider>
          </GitaLanguageProvider></ThemeProvider></FontScaleProvider>
        </SafeAreaInsetsContext.Provider>
      </NavigationContext.Provider>,
    );
  });
}
const close = () => act(() => tree.unmount());
const page = (reference: string) =>
  tree.root.findAllByType(GitaVersePage).find(node => node.props.verse.scriptureRef === reference)!;
const cases = (['en', 'hi', 'gu', 'kn'] as const).flatMap(lang => ['M', 'L'].map(size => ({ lang, size })));

test.each(cases)('Bhāgavatam heart → Saved Verses → reader in $lang/$size', async ({ lang, size }) => {
  await AsyncStorage.clear();
  navigate.mockClear();
  await AsyncStorage.setItem('@vedansh/font-scale', size);
  const saves = [{ chapter: 3, ref: '10.81.5' }, { chapter: 4, ref: '4.8.55' }];
  for (const { chapter, ref } of saves) {
    await open(reader(chapter, 1), lang);
    const heart = page(ref).findAll(node => node.props.accessibilityLabel === 'Add bookmark' && typeof node.props.onPress === 'function')[0];
    await act(async () => heart.props.onPress());
    close();
  }
  await open(<WishlistScreen navigation={navigation} route={{ name: 'Wishlist', key: 'saved' }} />, lang);
  try {
    for (const { chapter, ref } of saves) {
      const id = `srimad-bhagavatam:${chapter}:1`;
      const button = (prefix: string) => tree.root.findAll(node => node.props.testID === prefix + id && typeof node.props.onPress === 'function')[0];
      const row = button('saved-verse-');
      const citation = contentByLang(lang, `श्लोक ${ref}`, `Shloka ${ref}`);
      expect(row.findAllByType(Text).map(node => node.props.children)).toContain(citation);
      expect(row.props.accessibilityLabel).toContain(citation);
      expect(button('remove-saved-').props.accessibilityLabel).toContain(citation);
      act(() => row.props.onPress());
      expect(navigate).toHaveBeenLastCalledWith('HomeTab', {
        screen: 'BhagavatamReader', params: { chapter, initialIndex: 1 },
      });
    }
  } finally { close(); }
  const target = navigate.mock.lastCall![1];
  await open(reader(target.params.chapter, target.params.initialIndex), lang);
  try {
    const counter = tree.root.findAll(node => node.props.testID === 'gita-jump-trigger' && node.props.accessibilityValue)[0];
    expect(counter.props.accessibilityValue.text).toBe('4.8.55');
    expect(page('4.8.55').findAll(node => node.props.accessibilityLabel === 'Remove bookmark').length).toBeGreaterThan(0);
  } finally { close(); }
}, 30_000); // A cold Jest worker also loads the reader and its native shims.
