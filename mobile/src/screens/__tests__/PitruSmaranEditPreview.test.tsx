import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { __resetSmaranSolvesForTests } from '@/panchang/pitruSmaranSolves';
import { __resetCalendarSystemStoreForTests } from '@/panchang/usePanchang';
import { setCalendarSystemGlobal } from '@/panchang/panchangPrefs';
import { SMARAN_PREVIEW_DEBOUNCE_MS } from '@/panchang/useSmaranRulePreview';

/**
 * W24 — the पितृ स्मरण edit screen states its month convention and shows the
 * next date BEFORE Save. Kept beside `PitruSmaranScreens.test.tsx` rather than
 * inside it so the two can change independently.
 */

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: () => Promise.resolve(null),
  setItem: () => Promise.resolve(),
}));
jest.mock('expo-linear-gradient', () => {
  const r = require('react');
  const { View: RNView } = require('react-native');
  return { LinearGradient: ({ children, ...p }: Record<string, unknown>) => r.createElement(RNView, p, children) };
});
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  usePreventRemove: () => undefined,
  useIsFocused: () => true,
  useFocusEffect: () => undefined,
}));

jest.mock('@/panchang/pitruSmaran', () => {
  const actual = jest.requireActual('@/panchang/pitruSmaran');
  const nextObservanceForEntry = jest.fn((..._args: unknown[]): unknown => null);
  return {
    ...actual,
    nextObservanceForEntry,
    nextObservanceForEntrySteps: jest.fn(function* (...args: unknown[]) {
      return nextObservanceForEntry(...args);
    }),
    deriveTithiRuleFromDate: jest.fn(),
  };
});

const mockAddEntry = jest.fn();
jest.mock('@/contexts/PitruSmaranContext', () => ({
  usePitruSmaran: () => ({
    entries: [],
    isLoading: false,
    addEntry: mockAddEntry,
    updateEntry: jest.fn(),
    removeEntry: jest.fn(),
    getEntry: () => null,
  }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: 'granted', requestPermission: jest.fn() }),
}));

import { nextObservanceForEntry, nextObservanceForEntrySteps } from '@/panchang/pitruSmaran';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const PitruSmaranEditScreen = jest.requireActual<typeof import('../PitruSmaranEditScreen')>('../PitruSmaranEditScreen').default;

const mockedNext = jest.mocked(nextObservanceForEntry);
const mockedSteps = jest.mocked(nextObservanceForEntrySteps);

const trees: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => {
    trees.splice(0).forEach((t) => t.unmount());
  });
  jest.clearAllMocks();
  __resetSmaranSolvesForTests();
  __resetCalendarSystemStoreForTests('purnimant');
});

async function renderEdit(lang: 'hi' | 'en' = 'en') {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider>
        <ThemeProvider>
          <GitaLanguageProvider initialLang={lang}>
            <PitruSmaranEditScreen
              navigation={{ navigate: jest.fn(), goBack: jest.fn(), addListener: () => () => undefined, dispatch: jest.fn() } as never}
              route={{ key: 'e', name: 'PitruSmaranEdit', params: {} } as never}
            />
          </GitaLanguageProvider>
        </ThemeProvider>
      </FontScaleProvider>
    );
  });
  trees.push(tree);
  return tree;
}

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

function byLabel(tree: TestRenderer.ReactTestRenderer, label: string) {
  return tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
}

function textOf(tree: TestRenderer.ReactTestRenderer, testID: string): string {
  const nodes = tree.root.findAll((n) => n.props.testID === testID);
  if (nodes.length === 0) return '';
  return nodes[0]
    .findAllByType(Text)
    .map((n) => n.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
}

function chooseMaghaKrishnaAshtami(tree: TestRenderer.ReactTestRenderer) {
  act(() => byLabel(tree, 'Month Magha').props.onPress());
  act(() => byLabel(tree, 'Paksha Krishna').props.onPress());
  act(() => byLabel(tree, 'Tithi Ashtami').props.onPress());
}

describe('PitruSmaranEditScreen — convention and next date (W24)', () => {
  test('the month pickers state the purnimant convention', async () => {
    const en = await renderEdit('en');
    expect(textOf(en, 'smaran-convention-note')).toMatch(/purnimant reckoning/);
    expect(textOf(en, 'smaran-convention-note')).not.toMatch(/set to amanta/);
    const hi = await renderEdit('hi');
    expect(textOf(hi, 'smaran-convention-note')).toMatch(/पूर्णिमान्त/);
  });

  test('an app set to amanta is told the entry is still stored by the purnimant month', async () => {
    const tree = await renderEdit('en');
    // The user's own choice (marked dirty), exactly as the Panchang toggle sets it.
    act(() => setCalendarSystemGlobal('amanta'));
    expect(textOf(tree, 'smaran-convention-note')).toMatch(/set to amanta/);
  });

  test('no next-date row until the rule is complete, and no solve runs for an incomplete rule', async () => {
    const tree = await renderEdit();
    expect(tree.root.findAll((n) => n.props.testID === 'smaran-next-date')).toHaveLength(0);
    act(() => byLabel(tree, 'Month Magha').props.onPress());
    await wait(SMARAN_PREVIEW_DEBOUNCE_MS + 80);
    expect(tree.root.findAll((n) => n.props.testID === 'smaran-next-date')).toHaveLength(0);
    expect(mockedSteps).not.toHaveBeenCalled();
  });

  test('the next date is solved off the render path and shown before Save', async () => {
    mockedNext.mockReturnValue(new Date(2027, 0, 29));
    const tree = await renderEdit();
    chooseMaghaKrishnaAshtami(tree);
    // Nothing solved synchronously with the tap: the row says it is working.
    expect(mockedSteps).not.toHaveBeenCalled();
    expect(textOf(tree, 'smaran-next-date')).toMatch(/Working out/);
    await wait(SMARAN_PREVIEW_DEBOUNCE_MS + 120);
    expect(mockedSteps).toHaveBeenCalledTimes(1);
    expect(mockedSteps.mock.calls[0][0]).toEqual({ tithiRule: { lunarMonth: 11, paksha: 'krishna', tithi: 8 } });
    expect(textOf(tree, 'smaran-next-date')).toMatch(/29 Jan 2027/);
    // A preview is not a save.
    expect(mockAddEntry).not.toHaveBeenCalled();
  });

  test('quick chip changes solve once, for the last rule only', async () => {
    mockedNext.mockReturnValue(new Date(2027, 0, 30));
    const tree = await renderEdit();
    chooseMaghaKrishnaAshtami(tree);
    act(() => byLabel(tree, 'Tithi Navami').props.onPress());
    await wait(SMARAN_PREVIEW_DEBOUNCE_MS + 120);
    expect(mockedSteps).toHaveBeenCalledTimes(1);
    expect(mockedSteps.mock.calls[0][0]).toEqual({ tithiRule: { lunarMonth: 11, paksha: 'krishna', tithi: 9 } });
  });

  test('leaving the screen cancels a pending preview', async () => {
    mockedNext.mockReturnValue(new Date(2027, 0, 29));
    const tree = await renderEdit();
    chooseMaghaKrishnaAshtami(tree);
    act(() => {
      trees.splice(0).forEach((t) => t.unmount());
    });
    await wait(SMARAN_PREVIEW_DEBOUNCE_MS + 120);
    expect(mockedSteps).not.toHaveBeenCalled();
  });

  test('an unplaceable rule says so instead of showing a date', async () => {
    mockedNext.mockReturnValue(null);
    const tree = await renderEdit();
    chooseMaghaKrishnaAshtami(tree);
    await wait(SMARAN_PREVIEW_DEBOUNCE_MS + 120);
    expect(textOf(tree, 'smaran-next-date')).toMatch(/could not be worked out/i);
  });

  test('the Sarvapitri fallback previews its date too', async () => {
    mockedNext.mockReturnValue(new Date(2027, 8, 29));
    const tree = await renderEdit();
    act(() => byLabel(tree, 'Tithi unknown, save on Sarvapitri Amavasya').props.onPress());
    await wait(SMARAN_PREVIEW_DEBOUNCE_MS + 120);
    expect(mockedSteps.mock.calls[0][0]).toEqual({ tithiRule: 'sarvapitri' });
    expect(textOf(tree, 'smaran-next-date')).toMatch(/29 Sep 2027/);
  });
});
