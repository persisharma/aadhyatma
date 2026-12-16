import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Linking, View as mockView } from 'react-native';

// UX-08 / UX-05: when notification permission is denied the festival switch has
// its own explanation (the daily-verse card had the only one), and the screen's
// accessibility labels follow the reading language.

const mockAlarms = {
  alarms: [] as { id: string; enabled: boolean; time: { hour: number; minute: number } }[],
  isLoading: false,
  permissionStatus: 'granted',
};
const mockRoutine = {
  routines: [] as { id: string; reminder?: { hour: number; minute: number } }[],
  listStatus: 'ready',
};
const mockPrograms = {
  activeEnrollments: [] as { status: string; programId: string }[],
  reminderProgramIds: [] as string[],
  isLoading: false,
};
jest.mock('@/contexts/JapamAlarmsContext', () => ({ useJapamAlarms: () => mockAlarms }));
jest.mock('@/contexts/RoutineContext', () => ({ useRoutines: () => mockRoutine }));
jest.mock('@/contexts/SadhanaContext', () => ({ useSadhana: () => mockPrograms }));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));
jest.mock('@/components/tour/tourTargets', () => ({
  useTourTarget: () => ({ current: null }),
  scrollNodeIntoView: jest.fn(),
}));

const mockSetFestive = jest.fn(() => Promise.resolve());
const mockPrefs = {
  prefs: { dailyVerseEnabled: false, festiveRemindersEnabled: false, times: [{ hour: 7, minute: 0 }] },
  permissionStatus: 'denied' as string,
  canAskAgain: false,
  isLoading: false,
  setDailyVerseEnabled: jest.fn(() => Promise.resolve()),
  setFestiveRemindersEnabled: mockSetFestive,
  setTimes: jest.fn(() => Promise.resolve()),
};
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => mockPrefs,
}));

const { GitaLanguageProvider } =
  jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const ReminderSettingsScreen =
  jest.requireActual<typeof import('../ReminderSettingsScreen')>('../ReminderSettingsScreen').default;

function render(lang: 'hi' | 'en' | 'gu' | 'kn') {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <ReminderSettingsScreen navigation={{ goBack: jest.fn() } as never} route={{} as never} />
      </GitaLanguageProvider>,
    );
  });
  return tree;
}
const pressablesLabelled = (tree: TestRenderer.ReactTestRenderer, label: string) =>
  tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');

beforeEach(() => {
  jest.clearAllMocks();
  mockPrefs.permissionStatus = 'denied';
  mockPrefs.canAskAgain = false;
});

function manage(tree: TestRenderer.ReactTestRenderer) {
  act(() => tree.root.findByProps({ testID: 'reminder-daily' }).props.onPress());
}
test('a denied permission shows the reason in the festival card too, not only under the daily verse', () => {
  const tree = render('en');
  manage(tree);
  const banners = pressablesLabelled(tree, 'Open system settings');
  expect(banners).toHaveLength(2);
  const spy = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  act(() => banners[1].props.onPress());
  expect(spy).toHaveBeenCalled();
  act(() => tree.unmount());
});

test('while the OS can still ask, the festival banner re-requests for festival reminders', () => {
  mockPrefs.canAskAgain = true;
  const tree = render('en');
  manage(tree);
  const banners = pressablesLabelled(tree, 'Allow notifications');
  expect(banners).toHaveLength(2);
  act(() => banners[1].props.onPress());
  expect(mockSetFestive).toHaveBeenCalledWith(true);
  expect(mockPrefs.setDailyVerseEnabled).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

test('no banner when permission is not denied', () => {
  mockPrefs.permissionStatus = 'granted';
  const tree = render('en');
  manage(tree);
  expect(pressablesLabelled(tree, 'Open system settings')).toHaveLength(0);
  act(() => tree.unmount());
});

test.each([
  ['hi', 'वापस'],
  ['gu', 'પાછા'],
  ['kn', 'ಹಿಂದೆ'],
] as const)('the Back and banner labels are localized (%s)', (lang, back) => {
  const tree = render(lang);
  manage(tree);
  expect(pressablesLabelled(tree, back)).toHaveLength(1);
  expect(pressablesLabelled(tree, 'Back')).toHaveLength(0);
  expect(pressablesLabelled(tree, 'Open system settings')).toHaveLength(0);
  act(() => tree.unmount());
});

test('all four rows stay visible while off and update in place with independent alarm permission', async () => {
  const tree = render('en');
  expect(tree.root.findAllByProps({ testID: 'reminder-controls' })).toHaveLength(0);
  act(() => tree.root.findByProps({ testID: 'reminder-festivals' }).props.onPress());
  expect(tree.root.findByProps({ testID: 'reminder-controls' })).toBeDefined();
  act(() => tree.root.findByProps({ testID: 'reminder-done' }).props.onPress());
  expect(tree.root.findAllByProps({ testID: 'reminder-controls' })).toHaveLength(0);
  const status = () =>
    ['daily', 'japam', 'festivals', 'practice'].map(
      (key) => tree.root.findByProps({ testID: 'reminder-' + key + '-value' }).props.children,
    );
  expect(status()).toEqual(['Off', 'Off', 'Off', 'Off']);
  expect(tree.root.findByProps({ testID: 'card-art-bell' })).toBeDefined();
  const rerender = async () =>
    act(async () => {
      tree.update(
        <GitaLanguageProvider initialLang="en">
          <ReminderSettingsScreen navigation={{ goBack: jest.fn() } as never} route={{} as never} />
        </GitaLanguageProvider>,
      );
    });
  mockAlarms.alarms = [{ id: 'one', enabled: true, time: { hour: 8, minute: 15 } }];
  mockPrefs.prefs.dailyVerseEnabled = true;
  mockPrefs.prefs.festiveRemindersEnabled = true;
  mockPrograms.activeEnrollments = [{ programId: 'one', status: 'active' }];
  mockPrograms.reminderProgramIds = ['one'];
  await rerender();
  expect(status()).toEqual(['Blocked', 'On', 'Blocked', 'Blocked']);
  mockPrefs.permissionStatus = 'granted';
  mockAlarms.permissionStatus = 'denied';
  mockRoutine.routines = [{ id: 'abc', reminder: { hour: 19, minute: 0 } }];
  mockPrograms.reminderProgramIds = [];
  mockPrefs.prefs.times = [{ hour: 6, minute: 45 }];
  await rerender();
  expect(status()).toEqual(['On', 'Blocked', 'On', 'On']);
  const detail = (key: string) => tree.root.findByProps({ testID: 'reminder-' + key }).props.detail;
  expect(detail('daily')).toContain('06:45');
  expect(detail('japam')).toContain('08:15');
  expect(detail('practice')).toContain('19:00');
  expect(detail('festivals')).toContain('07:30 IST');
  mockPrefs.prefs.dailyVerseEnabled = false;
  mockPrefs.prefs.festiveRemindersEnabled = false;
  mockAlarms.alarms[0].enabled = false;
  await rerender();
  expect(status()[1]).toBe('Off');
  expect(detail('japam')).toContain('08:15');
  mockAlarms.alarms = [];
  mockRoutine.routines = [];
  await rerender();
  expect(status()).toEqual(['Off', 'Off', 'Off', 'Off']);
  act(() => tree.unmount());
});
