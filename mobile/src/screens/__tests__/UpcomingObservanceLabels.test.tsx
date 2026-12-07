import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { janmaTithiRuleFromBirthDate } from '@/panchang/janmaTithi';
import { deriveTithiRuleFromDate, type SmaranEntry } from '@/panchang/pitruSmaran';
import { ensureOccurrences, ensurePakshaWindow, __resetSmaranSolvesForTests } from '@/panchang/pitruSmaranSolves';
import { fullDate, observanceDateWithYearCue } from '@/panchang/pitruSmaranDisplay';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
let mockBirthDate: string;
let mockEntry: SmaranEntry;
jest.mock('@/panchang/useKundali', () => ({
  useBirthProfileRoster: () => ({
    hydrated: true, roster: { people: [{ id: 'fixture', date: mockBirthDate, time: '09:00', cityId: 'ujjain' }] },
  }),
}));
jest.mock('@/contexts/PitruSmaranContext', () => ({
  usePitruSmaran: () => ({ entries: [mockEntry], isLoading: false, getEntry: (id: string) => id === mockEntry.id ? mockEntry : null }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: 'granted' }),
}));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const Janma = jest.requireActual<typeof import('../JanmaTithiDetailScreen')>('../JanmaTithiDetailScreen').default;
const Pitru = jest.requireActual<typeof import('../PitruSmaranDetailScreen')>('../PitruSmaranDetailScreen').default;

const JanmaList = jest.requireActual<typeof import('../JanmaTithiListScreen')>('../JanmaTithiListScreen').default;
const PitruList = jest.requireActual<typeof import('../PitruSmaranListScreen')>('../PitruSmaranListScreen').default;

const labels = [
  ['en', 'Next observance', 'Following observance', 'This year', 'Next year'],
  ['hi', 'अगली तिथि', 'उसके बाद की तिथि', 'इस वर्ष', 'अगले वर्ष'],
  ['gu', 'આગામી તિથિ', 'ત્યાર પછીની તિથિ', 'આ વર્ષે', 'આવતા વર્ષે'],
  ['kn', 'ಮುಂದಿನ ತಿಥಿ', 'ಅದರ ನಂತರದ ತಿಥಿ', 'ಈ ವರ್ಷ', 'ಮುಂದಿನ ವರ್ಷ'],
] as const;

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  __resetSmaranSolvesForTests();
});

test.each([
  ['janma', '1992-01-01', '2026-12-07', '2027-01-04', null],
  ['janma', '1992-12-18', '2026-12-31', '2027-01-01', '2027-12-21'],
  ['shraddha', '1992-12-20', '2026-12-31', '2027-01-03', '2027-12-23'],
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
  ensurePakshaWindow(today.getFullYear());
  ensurePakshaWindow(today.getFullYear() + 1);
  for (const scale of ['M', 'L']) {
    await AsyncStorage.setItem('@vedansh/font-scale', scale);
    for (const [lang, next, following, thisYear, nextYear] of labels) {
      let tree!: TestRenderer.ReactTestRenderer;
      const nav = { navigate: jest.fn() };
      const list = kind === 'janma'
        ? <JanmaList navigation={nav as never} route={{} as never} />
        : <PitruList navigation={nav as never} route={{} as never} />;
      const wrap = (screen: React.ReactElement) => <FontScaleProvider><ThemeProvider>
        <GitaLanguageProvider initialLang={lang}>{screen}</GitaLanguageProvider>
      </ThemeProvider></FontScaleProvider>;
      const expectedDate = (date: Date) => {
        const year = date.getFullYear();
        const cue = year === today.getFullYear() ? thisYear : year === today.getFullYear() + 1 ? nextYear : null;
        return fullDate(date, lang) + (cue ? ` (${cue})` : '');
      };
      await act(async () => { tree = TestRenderer.create(wrap(list)); });
      try {
        const row = tree.root.findAll(node =>
          typeof node.props.onPress === 'function' &&
          node.props.accessibilityLabel?.includes(next + ' ' + expectedDate(dates[0]))
        )[0];
        expect(row).toBeDefined();
        act(() => row.props.onPress());
        const [name, params] = nav.navigate.mock.calls[0];
        expect(name).toBe(kind === 'janma' ? 'JanmaTithiDetail' : 'PitruSmaranDetail');
        const route = { name, params } as never;
        const detail = kind === 'janma' ? <Janma navigation={nav as never} route={route} />
          : <Pitru navigation={nav as never} route={route} />;
        await act(async () => { tree.update(wrap(detail)); });
        const rows = tree.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
        const hero = rows.findIndex(row => row.includes(next + ' · ' + expectedDate(dates[0]) + ' · '));
        const heading = rows.indexOf(following);
        expect(hero).toBeGreaterThanOrEqual(0);
        expect(heading).toBeGreaterThan(hero);
        expect(rows[heading + 1].endsWith(expectedDate(dates[1]))).toBe(true);
      } finally {
        act(() => tree.unmount());
      }
    }
  }
});

test.each(labels)('keeps only the absolute date outside this and next year in %s', (lang) => {
  const today = new Date(2026, 11, 31);
  for (const date of [new Date(2025, 11, 31), new Date(2028, 0, 1)]) {
    expect(observanceDateWithYearCue(date, today, lang)).toBe(fullDate(date, lang));
  }
});
