import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RoutineProvider, useRoutines } from '@/contexts/RoutineContext';
import RoutineAddItemsScreen from '@/screens/RoutineAddItemsScreen';
import RoutineDetailScreen from '@/screens/RoutineDetailScreen';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';

jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: 'en' }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: 'granted', canAskAgain: true, requestPermission: jest.fn() }),
}));
jest.mock('@/navigation/entryRoutes', () => ({ navigateToRoutineItem: jest.fn() }));
jest.mock('@/data/routine/units', () => ({ resolveRoutineItem: () => ({ titleHi: 'हनुमान', titleEn: 'Hanuman', subHi: 'पाठ', subEn: 'Reading' }) }));
jest.mock('@/components/TimeStepper', () => () => null);
jest.mock('@/components/DeityIcon', () => () => null);
jest.mock('@/components/CategoryIcon', () => () => null);
jest.mock('@/components/RoutineShell', () => ({ RoutineShell: ({ children }: React.PropsWithChildren) => children, RoutineButton: () => null }));
jest.mock('@/data/texts', () => ({ library: [{ id: 'hanuman', status: 'active', category: 'chalisa', deities: ['hanuman'], nameHi: 'हनुमान', nameEn: 'Hanuman' }] }));

const key = '@vedansh/routines';
const message = 'Your latest routine change could not be saved on this device.';
let ctx!: ReturnType<typeof useRoutines>;
function Probe() { ctx = useRoutines(); return null; }

beforeEach(async () => {
  await AsyncStorage.setItem(key, JSON.stringify([{ id: 'r', nameHi: 'साधना', nameEn: 'Practice', mode: 'daily', items: [] }]));
});
afterEach(() => jest.restoreAllMocks());

it.each([
  ['RoutineAddItems', RoutineAddItemsScreen],
  ['RoutineDetail', RoutineDetailScreen],
] as const)('%s shows the save warning while the routine is open', async (_name, Screen) => {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<FontScaleProvider><ThemeProvider><RoutineProvider><Probe />
      <Screen route={{ params: { routineId: 'r' } } as never} navigation={{ goBack: jest.fn(), navigate: jest.fn() } as never} />
    </RoutineProvider></ThemeProvider></FontScaleProvider>);
  });
  const alerts = () => tree.root.findAllByType(Text).filter(n => n.props.accessibilityRole === 'alert').map(n => n.props.children);
  expect(alerts()).toEqual([]);
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => { ctx.addItem('r', { kind: 'section', sourceId: 'hanuman' }); });
  expect(alerts()).toEqual([message]);
  // The routine stays open and editable rather than being blocked.
  expect(tree.root.findByType(Screen).findAll(n => typeof n.props.onPress === 'function').length).toBeGreaterThan(0);
  await act(async () => { ctx.retrySave(); });
  expect(alerts()).toEqual([]);
  expect(JSON.parse((await AsyncStorage.getItem(key))!)[0].items).toHaveLength(1);
  act(() => tree.unmount());
});
