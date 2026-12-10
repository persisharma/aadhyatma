import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Alert, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RoutineProvider } from '@/contexts/RoutineContext';
import RoutineAddItemsScreen from '@/screens/RoutineAddItemsScreen';
import AddToRoutineSheet from '@/components/AddToRoutineSheet';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import type { Lang } from '@/data/gita/language';

let mockLang: Lang = 'en';
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('@/notifications/deepLink', () => ({ navigationRef: {} }));
jest.mock('@/components/DeityIcon', () => () => null);
jest.mock('@/components/CategoryIcon', () => () => null);
jest.mock('@/components/RoutineShell', () => ({ RoutineShell: ({ children }: React.PropsWithChildren) => children, RoutineButton: () => null }));
jest.mock('@/components/TextField', () => () => null);
jest.mock('@/data/texts', () => ({ library: [{ id: 'hanuman', status: 'active', category: 'chalisa', deities: ['hanuman'], nameHi: 'हनुमान', nameEn: 'Hanuman' }] }));

const key = '@vedansh/routines';
const item = { id: 'old', kind: 'section', sourceId: 'hanuman', weekdays: [2] };
const stored = async () => JSON.parse((await AsyncStorage.getItem(key))!)[0].items;
beforeEach(async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 5, 12)); // Saturday
  await AsyncStorage.setItem(key, JSON.stringify([{ id: 'r', nameHi: 'साधना', nameEn: 'Practice', mode: 'weekday', items: [item] }]));
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

const names = {
  hi: ['मंगलवार', 'शनिवार'], en: ['Tuesday', 'Saturday'],
  gu: ['મંગળવાર', 'શનિવાર'], kn: ['ಮಂಗಳವಾರ', 'ಶನಿವಾರ'],
  mr: ['मंगळवार', 'शनिवार'], te: ['మంగళవారం', 'శనివారం'],
};
const matrix = (Object.keys(names) as Lang[]).flatMap(lang => ['M', 'L'].map(size => ({ lang, size })));
it.each(matrix)('edits Saturday from both entry points in $lang at $size', async ({ lang, size }) => {
  await AsyncStorage.setItem('@vedansh/font-scale', size);
  jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => { throw new Error('No locale data'); });
  mockLang = lang;
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<FontScaleProvider><ThemeProvider><RoutineProvider>
      <RoutineAddItemsScreen route={{ params: { routineId: 'r' } } as never} navigation={{ goBack: jest.fn() } as never} />
      <AddToRoutineSheet sourceId="hanuman" onClose={jest.fn()} />
    </RoutineProvider></ThemeProvider></FontScaleProvider>);
  });
  const rows = () => tree.root.findByType(RoutineAddItemsScreen).findAll(n => typeof n.props.onPress === 'function');
  const practice = () => rows().find(p => p.props.hitSlop === 10)!;
  const sheetRow = () => tree.root.findByType(AddToRoutineSheet).findAll(n => typeof n.props.onPress === 'function')
    .find(p => p.props.accessibilityState?.selected !== undefined)!;
  expect(sheetRow().findAllByType(Text).map(label => label.props.children)).toContain(names[lang][1]);
  expect(rows().some(row => row.props.accessibilityLabel === names[lang][1])).toBe(true);
  expect(practice().props.accessibilityState.selected).toBe(false);
  act(() => practice().props.onPress());
  expect(await stored()).toEqual([{ ...item, weekdays: [2, 6] }]);
  expect(sheetRow().props.accessibilityState.selected).toBe(true);
  act(() => sheetRow().props.onPress());
  expect(await stored()).toEqual([item]);
  act(() => rows().find(row => row.props.accessibilityLabel === names[lang][0])!.props.onPress());
  expect(practice().props.accessibilityState.selected).toBe(true);
  act(() => practice().props.onPress());
  expect(await stored()).toEqual([item]);
  const [title, message, buttons] = alert.mock.calls[0];
  expect(title).toBeTruthy();
  expect(message).toBeTruthy();
  expect(buttons?.map(b => b.style)).toEqual(['cancel', 'destructive']);
  act(() => buttons![1].onPress!());
  expect(await stored()).toEqual([]);
  act(() => tree.unmount());
});
