import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { janmaTithiRuleFromBirthDate } from '@/panchang/janmaTithi';
import { deriveTithiRuleFromDate, type SmaranEntry } from '@/panchang/pitruSmaran';
import { ensureOccurrences, __resetSmaranSolvesForTests } from '@/panchang/pitruSmaranSolves';
import { fullDate } from '@/panchang/pitruSmaranDisplay';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
let mockBirthDate: string;
let mockEntry: SmaranEntry;
jest.mock('@/panchang/useKundali', () => ({
  useBirthProfileRoster: () => ({
    hydrated: true, roster: { people: [{ id: 'fixture', date: mockBirthDate, time: '09:00', cityId: 'ujjain' }] },
  }),
}));
jest.mock('@/contexts/PitruSmaranContext', () => ({
  usePitruSmaran: () => ({ getEntry: (id: string) => id === mockEntry.id ? mockEntry : null }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: 'granted' }),
}));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const Janma = jest.requireActual<typeof import('../JanmaTithiDetailScreen')>('../JanmaTithiDetailScreen').default;
const Pitru = jest.requireActual<typeof import('../PitruSmaranDetailScreen')>('../PitruSmaranDetailScreen').default;

const labels = [
  ['en', 'Next observance', 'Following observance'],
  ['hi', 'अगली तिथि', 'उसके बाद की तिथि'],
  ['gu', 'આગામી તિથિ', 'ત્યાર પછીની તિથિ'],
  ['kn', 'ಮುಂದಿನ ತಿಥಿ', 'ಅದರ ನಂತರದ ತಿಥಿ'],
] as const;

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  __resetSmaranSolvesForTests();
});

test.each([
  ['janma', '1992-01-01', '2026-12-07', '2027-01-04', null],
  ['janma', '1992-12-18', '2027-01-01', '2027-01-01', '2027-12-21'],
  ['shraddha', '1992-12-20', '2027-01-01', '2027-01-03', '2027-12-23'],
] as const)('%s detail for %s viewed on %s', async (kind, recorded, viewed, first, second) => {
  const localDate = (iso: string) => new Date(iso + 'T00:00:00');
  const today = localDate(viewed);
  jest.useFakeTimers({ now: today });
  jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({
    width: 320, height: 640, scale: 2, fontScale: 1.4,
  } as ReturnType<typeof useWindowDimensions>);
  mockBirthDate = recorded;
  const rule = kind === 'janma' ? janmaTithiRuleFromBirthDate(recorded)! : deriveTithiRuleFromDate(localDate(recorded));
  mockEntry = { id: 'fixture', relation: 'dadaji', createdAtMs: 0, tithiRule: rule };
  // Warm the real occurrence store as the listing can before opening the detail.
  const dates = ensureOccurrences(rule, today, 2, kind);
  expect(fullDate(dates[0], 'en')).toBe(fullDate(localDate(first), 'en'));
  if (second) expect(fullDate(dates[1], 'en')).toBe(fullDate(localDate(second), 'en'));
  const screen = kind === 'janma'
    ? <Janma navigation={{} as never} route={{ params: { personId: 'fixture' } } as never} />
    : <Pitru navigation={{} as never} route={{ params: { entryId: 'fixture' } } as never} />;
  for (const scale of ['M', 'L']) {
    await AsyncStorage.setItem('@vedansh/font-scale', scale);
    for (const [lang, next, following] of labels) {
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = TestRenderer.create(<FontScaleProvider><ThemeProvider>
          <GitaLanguageProvider initialLang={lang}>{screen}</GitaLanguageProvider>
        </ThemeProvider></FontScaleProvider>);
      });
      try {
        const rows = tree.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
        const hero = rows.findIndex(row => row.includes(next + ' · ' + fullDate(dates[0], lang)));
        const heading = rows.indexOf(following);
        expect(hero).toBeGreaterThanOrEqual(0);
        expect(heading).toBeGreaterThan(hero);
        expect(rows[heading + 1]).toContain(fullDate(dates[1], lang));
      } finally {
        act(() => tree.unmount());
      }
    }
  }
});
