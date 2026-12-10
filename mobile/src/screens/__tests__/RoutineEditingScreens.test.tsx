import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ScrollView, StyleSheet, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RoutineProvider } from '@/contexts/RoutineContext';
import RoutineAddItemsScreen from '@/screens/RoutineAddItemsScreen';
import RoutineDetailScreen from '@/screens/RoutineDetailScreen';
import CreateRoutineScreen from '@/screens/CreateRoutineScreen';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import type { Lang } from '@/data/gita/language';

/**
 * Routine creation and editing on screen (W16): a routine can be created without
 * typing a name; Done is pinned outside the list with a count; weekday chips are
 * localized and 44pt; a japam item's malas can be set; a routine can be renamed and
 * its items reordered.
 */
let mockLang: Lang = 'en';
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('@/notifications/deepLink', () => ({ navigationRef: {} }));
jest.mock('@/components/DeityIcon', () => () => null);
jest.mock('@/components/CategoryIcon', () => () => null);
jest.mock('@/components/BackgroundLayer', () => () => null);
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: 'granted', canAskAgain: true, requestPermission: jest.fn() }),
}));
jest.mock('@/data/texts', () => ({ library: [
  { id: 'hanuman-chalisa', status: 'active', category: 'chalisa', deities: ['hanuman'], nameHi: 'हनुमान चालीसा', nameEn: 'Hanuman Chalisa' },
  { id: 'gayatri-mantra', status: 'active', category: 'japam', deities: ['savitr'], nameHi: 'गायत्री मंत्र', nameEn: 'Gayatri Mantra' },
] }));

const KEY = '@vedansh/routines';
const ROUTINE = { id: 'r', nameHi: 'प्रातः साधना', nameEn: 'Morning Sadhana', mode: 'weekday', createdAt: 1, items: [
  { id: 'a', kind: 'section', sourceId: 'hanuman-chalisa', weekdays: [6] },
  { id: 'b', kind: 'japam', sourceId: 'gayatri-mantra', targetRounds: 1, weekdays: [6] },
] };
const stored = async () => JSON.parse((await AsyncStorage.getItem(KEY))!);
const nav = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };

beforeEach(async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 5, 12)); // Saturday
  mockLang = 'en';
  Object.values(nav).forEach((fn) => fn.mockClear());
  await AsyncStorage.clear();
  await AsyncStorage.setItem(KEY, JSON.stringify([ROUTINE]));
});
afterEach(() => { jest.useRealTimers(); });

async function render(node: React.ReactElement) {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<FontScaleProvider><ThemeProvider><RoutineProvider>{node}</RoutineProvider></ThemeProvider></FontScaleProvider>);
  });
  return tree;
}
const byId = (tree: TestRenderer.ReactTestRenderer, id: string) =>
  tree.root.findAll((n) => n.props.testID === id && (typeof n.props.onPress === 'function' || typeof n.props.onChangeText === 'function'))[0];
const texts = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));

describe('Add content', () => {
  const screen = <RoutineAddItemsScreen route={{ params: { routineId: 'r' } } as never} navigation={nav as never} />;

  test('Done is pinned outside the scrolling list and counts the day’s items', async () => {
    const tree = await render(screen);
    const footer = tree.root.findAll((n) => n.props.testID === 'routine-add-footer')[0];
    const inScroll = (node: TestRenderer.ReactTestInstance | null): boolean =>
      !!node && (node.type === ScrollView || inScroll(node.parent));
    expect(inScroll(footer.parent)).toBe(false);
    // The helper does detect the list rows, so the assertion above is meaningful.
    expect(inScroll(byId(tree, 'routine-rounds-plus-gayatri-mantra'))).toBe(true);
    const done = byId(tree, 'routine-add-done');
    expect(done.props.accessibilityLabel).toBe('Done, 2 added');
    expect(texts(tree)).toContain('Done · 2');
    act(() => done.props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('RoutineToday');
  });

  test.each([['hi', 'मंगल', 'मंगलवार'], ['kn', 'ಮಂಗಳ', 'ಮಂಗಳವಾರ'], ['te', 'మంగళ', 'మంగళవారం'], ['en', 'Tue', 'Tuesday']] as [Lang, string, string][])(
    '%s: weekday chips read in the reading language and are 44pt tall', async (lang, short, full) => {
      mockLang = lang;
      const tree = await render(screen);
      const chip = tree.root.findAll((n) => n.props.accessibilityLabel === full && typeof n.props.onPress === 'function')[0];
      expect(StyleSheet.flatten(chip.props.style).minHeight).toBe(44);
      expect(chip.findAllByType(Text).map((n) => n.props.children)).toEqual([short]);
      // Another day has none of Saturday's items.
      act(() => chip.props.onPress());
      expect(byId(tree, 'routine-add-done').props.accessibilityLabel).toContain('0');
    });

  test('an added mantra can be set to more than one mala', async () => {
    const tree = await render(screen);
    expect(byId(tree, 'routine-rounds-plus-hanuman-chalisa')).toBeUndefined();
    expect(byId(tree, 'routine-rounds-minus-gayatri-mantra').props.disabled).toBe(true);
    act(() => byId(tree, 'routine-rounds-plus-gayatri-mantra').props.onPress());
    act(() => byId(tree, 'routine-rounds-plus-gayatri-mantra').props.onPress());
    expect((await stored())[0].items[1]).toEqual({ ...ROUTINE.items[1], targetRounds: 3 });
    expect(texts(tree)).toContain('3 mala · 324');
    act(() => byId(tree, 'routine-rounds-minus-gayatri-mantra').props.onPress());
    expect((await stored())[0].items[1].targetRounds).toBe(2);
  });
});

describe('Routine detail', () => {
  const screen = <RoutineDetailScreen route={{ params: { routineId: 'r' } } as never} navigation={nav as never} />;

  test('rename edits the name for the reading language and keeps the rest', async () => {
    const tree = await render(screen);
    act(() => byId(tree, 'routine-rename').props.onPress());
    const input = byId(tree, 'routine-rename-input');
    expect(input.props.value).toBe('Morning Sadhana');
    act(() => input.props.onChangeText('  Evening practice '));
    act(() => byId(tree, 'routine-rename-save').props.onPress());
    expect((await stored())[0]).toEqual({ ...ROUTINE, nameEn: 'Evening practice' });
    expect(byId(tree, 'routine-rename-input')).toBeUndefined();
  });

  test('a blank name cannot be saved and Cancel leaves the routine alone', async () => {
    const tree = await render(screen);
    act(() => byId(tree, 'routine-rename').props.onPress());
    act(() => byId(tree, 'routine-rename-input').props.onChangeText('   '));
    expect(byId(tree, 'routine-rename-save').props.disabled).toBe(true);
    act(() => byId(tree, 'routine-rename-cancel').props.onPress());
    expect(await stored()).toEqual([ROUTINE]);
  });

  test('items move up and down; the ends are disabled', async () => {
    const tree = await render(screen);
    expect(byId(tree, 'routine-move-up-0').props.disabled).toBe(true);
    expect(byId(tree, 'routine-move-down-1').props.disabled).toBe(true);
    expect(byId(tree, 'routine-move-down-0').props.accessibilityLabel).toBe('Move down: Hanuman Chalisa');
    act(() => byId(tree, 'routine-move-down-0').props.onPress());
    expect((await stored())[0].items).toEqual([ROUTINE.items[1], ROUTINE.items[0]]);
  });

  test('weekday names on the detail screen follow the reading language', async () => {
    mockLang = 'gu';
    const tree = await render(screen);
    expect(texts(tree)).toContain('શનિ');
    expect(texts(tree)).not.toContain('Sat');
  });
});

describe('Create routine', () => {
  test('a routine can be created without typing a name', async () => {
    const tree = await render(<CreateRoutineScreen route={{} as never} navigation={nav as never} />);
    const press = (label: string) => act(() => tree.root.findAll((n) => typeof n.props.onPress === 'function'
      && n.findAllByType(Text).some((t) => [t.props.children].flat().join('') === label))[0].props.onPress());
    press('Build your own');
    // "Morning Sadhana" is taken by the stored routine, so the suggestion moves on.
    expect(texts(tree).join(' ')).toContain('“Routine 2”');
    press('Next');
    press('Daily — same every day');
    press('Create routine');
    const list = await stored();
    expect(list).toHaveLength(2);
    expect(list[1]).toMatchObject({ nameHi: 'साधना 2', nameEn: 'Routine 2', mode: 'daily', items: [] });
    expect(nav.replace).toHaveBeenCalledWith('RoutineAddItems', { routineId: list[1].id });
  });
});
