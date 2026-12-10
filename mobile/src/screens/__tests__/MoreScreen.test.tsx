import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Linking, Modal, Text } from 'react-native';
import { INSTAGRAM_URL } from '@/data/shareLinks';
import { readAloudRowLabel } from '@/components/ReadAloudSettingsSheet';
import { DEFAULT_READ_ALOUD_PREFS } from '@/readAloud/prefs';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import LanguagePickerSheet from '@/components/LanguagePickerSheet';
import ReadingSizePickerSheet from '@/components/ReadingSizePickerSheet';
import ReadAloudSettingsSheet from '@/components/ReadAloudSettingsSheet';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, [effect]),
}));

/**
 * MoreScreen redesign (V4 grouped-list): three inset lists — साधना / ऐप / जानकारी.
 * These tests pin the structure (rows present with the a11y labels the Maestro
 * more-smoke flow relies on), navigation targets, and that Language / Reading-size
 * rows open their picker sheets instead of the old inline controls.
 */

const mockGetItem = jest.fn((_key: string) => Promise.resolve<string | null>(null));
const mockSetItem = jest.fn((_key: string, _value: string) => Promise.resolve());
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (key: string) => mockGetItem(key),
  setItem: (key: string, value: string) => mockSetItem(key, value),
}));
jest.mock('expo-linear-gradient', () => {
  const r = require('react');
  const { View } = require('react-native');
  return { LinearGradient: ({ children, ...p }: Record<string, unknown>) => r.createElement(View, p, children) };
});

jest.mock('@/contexts/BookmarksContext', () => ({
  useBookmarks: () => ({ bookmarks: [] }),
}));
jest.mock('@/contexts/UserActivityContext', () => ({
  useUserActivity: () => ({
    lifetimeTotals: () => ({ totalReads: 1, totalBeads: 0, totalRounds: 0, perSource: {}, perMantra: {}, activeDays: 1 }),
    currentStreak: () => 1,
  }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ prefs: { dailyVerseEnabled: true, times: [{ hour: 7, minute: 0 }] } }),
}));
jest.mock('@/contexts/JapamAlarmsContext', () => ({
  useJapamAlarms: () => ({ alarms: [] }),
}));
jest.mock('@/components/explore/ExplorePreview', () => ({ __esModule: true, default: ({ onClose }: { onClose: () => void }) => require('react').createElement('ExplorePreview', { onClose }) }));
jest.mock('@/components/LocationPickerModal', () => ({ __esModule: true, default: (props: Record<string, unknown>) => require('react').createElement('LocationPickerModal', props) }));
jest.mock('@/contexts/PanchangLocationContext', () => ({
  usePanchangLocation: () => ({ location: { cityId: 'ujjain', labelHi: 'उज्जैन', labelEn: 'Ujjain' }, isLoading: false }),
}));
const mockResetTour = jest.fn();
jest.mock('@/contexts/TourContext', () => ({
  useTour: () => ({ resetTour: mockResetTour }),
}));
const mockOpenRatingPrompt = jest.fn();
jest.mock('@/contexts/RatingPromptContext', () => ({
  useRatingPrompt: () => ({ open: mockOpenRatingPrompt }),
}));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const MoreScreen = jest.requireActual<typeof import('../MoreScreen')>('../MoreScreen').default;

function makeNav() {
  const parentNavigate = jest.fn();
  return { navigate: jest.fn(), goBack: jest.fn(), parentNavigate, getParent: () => ({ navigate: parentNavigate }) };
}

async function renderMore(nav: ReturnType<typeof makeNav>, params?: { returnTab?: string }) {
  let tree: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider>
        <ThemeProvider>
          <GitaLanguageProvider initialLang="hi">
            <MoreScreen navigation={nav as never} route={{ key: 'MoreHome', name: 'MoreHome', params } as never} />
          </GitaLanguageProvider>
        </ThemeProvider>
      </FontScaleProvider>
    );
  });
  return tree!;
}

function byLabel(tree: TestRenderer.ReactTestRenderer, label: string) {
  return tree.root.findAll(
    (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function'
  )[0];
}

describe('MoreScreen (redesign)', () => {
  test('the settings hub returns to Home from its back button', async () => {
    const nav = makeNav();
    const tree = await renderMore(nav);
    act(() => tree.root.findByProps({ testID: 'settings-back' }).props.onPress());
    expect(nav.parentNavigate).toHaveBeenCalledWith('HomeTab', { screen: 'Home' });
  });
  // W25 — Settings opened from another tab root returns there, not to Home.
  test('Back returns to the tab Settings was opened from', async () => {
    const nav = makeNav();
    const tree = await renderMore(nav, { returnTab: 'PanchangTab' });
    // The label must not announce Home when Back goes elsewhere.
    expect(tree.root.findByProps({ testID: 'settings-back' }).props.accessibilityLabel).not.toMatch(/Home|होम/);
    act(() => tree.root.findByProps({ testID: 'settings-back' }).props.onPress());
    expect(nav.parentNavigate).toHaveBeenCalledWith('PanchangTab');
    expect(nav.parentNavigate).not.toHaveBeenCalledWith('HomeTab', expect.anything());
  });

  test('an unknown return tab falls back to Home', async () => {
    const nav = makeNav();
    const tree = await renderMore(nav, { returnTab: 'NotATab' });
    expect(tree.root.findByProps({ testID: 'settings-back' }).props.accessibilityLabel).toMatch(/Home|होम/);
    act(() => tree.root.findByProps({ testID: 'settings-back' }).props.onPress());
    expect(nav.parentNavigate).toHaveBeenCalledWith('HomeTab', { screen: 'Home' });
  });

  // W25 — the Panchang city is a setting; it must be reachable from Settings.
  test('the City row shows the shared Panchang city and opens the same picker', async () => {
    const tree = await renderMore(makeNav());
    const row = tree.root.findByProps({ testID: 'more-city' });
    expect(row.props.accessibilityLabel).toBe('शहर, उज्जैन');
    expect(tree.root.findAllByType('LocationPickerModal' as never)).toHaveLength(0);
    await act(async () => { row.props.onPress(); });
    const picker = tree.root.findByType('LocationPickerModal' as never);
    expect(picker.props.visible).toBe(true);
    await act(async () => { picker.props.onClose(); });
    expect(tree.root.findAllByType('LocationPickerModal' as never)).toHaveLength(0);
  });

  beforeEach(() => {
    mockGetItem.mockReset().mockResolvedValue(null);
    mockSetItem.mockReset().mockResolvedValue(undefined);
    mockResetTour.mockClear();
    mockOpenRatingPrompt.mockClear();
  });

  test('renders the practice/app/info rows with their a11y labels', async () => {
    const tree = await renderMore(makeNav());
    expect(byLabel(tree, 'Open Sadhak profile')).toBeDefined();
    expect(byLabel(tree, 'Saved verses, 0 verses saved')).toBeDefined();
    expect(byLabel(tree, 'Reminders, daily verse on at 07:00')).toBeDefined();
    expect(byLabel(tree, 'Japam alarms, none set')).toBeDefined();
    expect(byLabel(tree, 'Language, Hindi')).toBeDefined();
    expect(byLabel(tree, 'Reading size, Standard')).toBeDefined();
    expect(byLabel(tree, 'Read aloud settings')).toBeDefined();
    expect(byLabel(tree, 'Home-Screen Widgets')).toBeDefined();
    expect(byLabel(tree, 'Rate the app')).toBeDefined();
    expect(byLabel(tree, 'Follow on Instagram')).toBeDefined();
    expect(byLabel(tree, 'About and disclaimer')).toBeDefined();
    expect(byLabel(tree, 'Report an error')).toBeDefined();
    expect(byLabel(tree, 'Show App Tour')).toBeDefined();
  });

  // W4 — Vastu Disha, Daan Punya and Home-Screen Widgets showed a permanent NEW
  // state "for one release". It is retired; the three family rows keep NEW as
  // their empty-state cue.
  test('launch NEW states are retired; the empty-state NEW cues remain', async () => {
    const tree = await renderMore(makeNav());
    const rowText = (testID: string) =>
      tree.root
        .findByProps({ testID })
        .findAllByType(Text)
        .map((n) => [n.props.children].flat(Number.POSITIVE_INFINITY).join(''));
    for (const [testID, label] of [
      ['more-vastu-disha', 'Vastu Disha'],
      ['more-daan-punya', 'Daan Punya'],
      ['more-home-widgets', 'Home-Screen Widgets'],
    ] as const) {
      expect(rowText(testID)).not.toContain('NEW');
      expect(byLabel(tree, label)).toBeDefined();
      expect(byLabel(tree, `${label}, new`)).toBeUndefined();
    }
    // Nothing saved yet in this render, so each family row still invites a first entry.
    expect(byLabel(tree, 'Kul Parampara, new')).toBeDefined();
    expect(rowText('more-kul-parampara')).toContain('NEW');
  });

  test('Explore is a replay action with no preference toggle', async () => {
    const tree = await renderMore(makeNav());
    expect(tree.root.findAllByType('ExplorePreview' as never)).toHaveLength(0);
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Suggest sections on launch' })).toHaveLength(0);
    await act(async () => byLabel(tree, 'Explore sections').props.onPress());
    expect(tree.root.findAllByType('ExplorePreview' as never)).toHaveLength(1);
    act(() => tree.root.findByType('ExplorePreview' as never).props.onClose());
    expect(tree.root.findAllByType('ExplorePreview' as never)).toHaveLength(0);
    act(() => tree.unmount());
  });

  test('tapping Show App Tour replays the feature tour', async () => {
    const tree = await renderMore(makeNav());
    act(() => byLabel(tree, 'Show App Tour').props.onPress());
    expect(mockResetTour).toHaveBeenCalled();
  });

  test('rows navigate to their destinations', async () => {
    const nav = makeNav();
    const tree = await renderMore(nav);
    act(() => byLabel(tree, 'Open Sadhak profile').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('Profile');
    act(() => byLabel(tree, 'Saved verses, 0 verses saved').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('Wishlist');
    act(() => byLabel(tree, 'Reminders, daily verse on at 07:00').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('Reminders');
    act(() => byLabel(tree, 'Japam alarms, none set').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('JapamAlarms');
    act(() => byLabel(tree, 'Home-Screen Widgets').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('WidgetGallery');
  });

  test('tapping Rate the app opens the rating sheet instead of leaving the app', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const tree = await renderMore(makeNav());
    act(() => byLabel(tree, 'Rate the app').props.onPress());
    expect(mockOpenRatingPrompt).toHaveBeenCalledTimes(1);
    // The store hand-off happens from the sheet's primary button, not this row.
    expect(openURL).not.toHaveBeenCalled();
    openURL.mockRestore();
  });

  test('tapping Follow on Instagram opens the public profile URL', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const tree = await renderMore(makeNav());
    await act(async () => byLabel(tree, 'Follow on Instagram').props.onPress());
    expect(openURL).toHaveBeenCalledWith(INSTAGRAM_URL);
    openURL.mockRestore();
  });

  const openModals = (tree: TestRenderer.ReactTestRenderer) =>
    tree.root.findAllByType(Modal).filter((m) => m.props.visible === true).length;

  test('tapping Language opens a picker sheet', async () => {
    const tree = await renderMore(makeNav());
    expect(openModals(tree)).toBe(0);
    act(() => byLabel(tree, 'Language, Hindi').props.onPress());
    expect(openModals(tree)).toBe(1);
  });

  test('closed settings sheets do no mount work when More opens', async () => {
    const tree = await renderMore(makeNav());
    expect(tree.root.findAllByType(LanguagePickerSheet)).toHaveLength(0);
    expect(tree.root.findAllByType(ReadingSizePickerSheet)).toHaveLength(0);
    expect(tree.root.findAllByType(ReadAloudSettingsSheet)).toHaveLength(0);
    act(() => byLabel(tree, 'Language, Hindi').props.onPress());
    expect(tree.root.findAllByType(LanguagePickerSheet)).toHaveLength(1);
    act(() => tree.root.findByType(LanguagePickerSheet).props.onClose());
    expect(tree.root.findAllByType(LanguagePickerSheet)).toHaveLength(0);
    act(() => tree.unmount());
  });

  test('tapping Reading size opens a picker sheet', async () => {
    const tree = await renderMore(makeNav());
    expect(openModals(tree)).toBe(0);
    act(() => byLabel(tree, 'Reading size, Standard').props.onPress());
    expect(openModals(tree)).toBe(1);
  });

  test('tapping Read Aloud opens its settings sheet', async () => {
    const tree = await renderMore(makeNav());
    expect(openModals(tree)).toBe(0);
    act(() => byLabel(tree, 'Read aloud settings').props.onPress());
    expect(openModals(tree)).toBe(1);
  });

  test('the Read Aloud row shows what will be spoken, from the shared label helper', async () => {
    // State text comes from `readAloudRowLabel`, the same function the sheet uses, so
    // the row and the sheet cannot drift (mirrors the readingSizeLabel arrangement).
    const tree = await renderMore(makeNav());
    const text = tree.root
      .findAllByType(Text)
      .map((n) => n.props.children)
      .flat(Number.POSITIVE_INFINITY)
      .join(' ');
    expect(text).toContain(readAloudRowLabel(DEFAULT_READ_ALOUD_PREFS, 'hi', 'unknown'));
  });

  test('the Janma Tithi door opens the family list', async () => {
    const nav = makeNav();
    const tree = await renderMore(nav);
    act(() => byLabel(tree, 'Janma Tithi, none saved').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('JanmaTithiList');
  });

  test('the Sadhana rows are ordered by importance (design.md §37)', async () => {
    // Daily-practice loop (reminders → japam → saved verses), then family & lineage
    // records (kuldev → ancestors → birthdays), then the occasional vastu tool. A new
    // row must slot into its tier, not append at the bottom.
    const tree = await renderMore(makeNav());
    const labels = tree.root
      .findAll((n) => typeof n.props.accessibilityLabel === 'string' && typeof n.props.onPress === 'function')
      .map((n) => n.props.accessibilityLabel as string);
    const idx = (prefix: string) => labels.findIndex((l) => l.startsWith(prefix));
    const order = [
      'Open Sadhak profile',
      'Reminders,',
      'Japam alarms,',
      'Saved verses,',
      'Kul Parampara',
      'Pitru Smaran,',
      'Janma Tithi,',
      'Vastu Disha',
    ].map(idx);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test('the Read Aloud row sits after the two feature-tour anchor rows', async () => {
    // RULEBOOK §6.1 pins the tour's final steps to Language + Reading Size. A row
    // below them is safe only while no tour step is added for it; this asserts the
    // order the docs claim.
    const tree = await renderMore(makeNav());
    const labels = tree.root
      .findAll((n) => typeof n.props.accessibilityLabel === 'string' && typeof n.props.onPress === 'function')
      .map((n) => n.props.accessibilityLabel as string);
    expect(labels.indexOf('Read aloud settings')).toBeGreaterThan(labels.indexOf('Language, Hindi'));
    expect(labels.indexOf('Read aloud settings')).toBeGreaterThan(
      labels.indexOf('Reading size, Standard')
    );
  });
});

