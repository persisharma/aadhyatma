import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Linking, View as mockView } from 'react-native';

// UX-08 / UX-05: when notification permission is denied the festival switch has
// its own explanation (the daily-verse card had the only one), and the screen's
// accessibility labels follow the reading language.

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

// The times card stays editable while a sankalp reminder uses the first time.
const mockSadhana: { activeEnrollments: object[]; reminderProgramIds: string[] } = { activeEnrollments: [], reminderProgramIds: [] };
jest.mock('@/contexts/SadhanaContext', () => ({ useSadhana: () => mockSadhana }));

// The read-only overview (W12) reads the saved alarms and the OS pending list.
const mockAlarms: { alarms: object[] } = { alarms: [] };
jest.mock('@/contexts/JapamAlarmsContext', () => ({ useJapamAlarms: () => mockAlarms }));
const mockPending = jest.fn(async (): Promise<object[]> => []);
jest.mock('expo-notifications', () => ({ getAllScheduledNotificationsAsync: () => mockPending() }));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const ReminderSettingsScreen = jest.requireActual<typeof import('../ReminderSettingsScreen')>('../ReminderSettingsScreen').default;

function render(lang: 'hi' | 'en' | 'gu' | 'kn') {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <ReminderSettingsScreen navigation={{ goBack: jest.fn() } as never} route={{} as never} />
      </GitaLanguageProvider>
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

test('a denied permission shows the reason in the festival card too, not only under the daily verse', () => {
  const tree = render('en');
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
  expect(pressablesLabelled(tree, 'Open system settings')).toHaveLength(0);
  act(() => tree.unmount());
});

test.each([
  ['hi', 'वापस'],
  ['gu', 'પાછા'],
  ['kn', 'ಹಿಂದೆ'],
] as const)('the Back and banner labels are localized (%s)', (lang, back) => {
  const tree = render(lang);
  expect(pressablesLabelled(tree, back)).toHaveLength(1);
  expect(pressablesLabelled(tree, 'Back')).toHaveLength(0);
  expect(pressablesLabelled(tree, 'Open system settings')).toHaveLength(0);
  act(() => tree.unmount());
});

// ── W12: read-only overview of every other reminder family; times disabled when off ──

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
function renderWithNav(lang: 'hi' | 'en' | 'gu' | 'kn' | 'mr' | 'te' = 'en') {
  const tabs = { navigate: jest.fn() };
  const off = jest.fn();
  const navigation = { goBack: jest.fn(), navigate: jest.fn(), getParent: () => tabs, addListener: jest.fn(() => off) };
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <ReminderSettingsScreen navigation={navigation as never} route={{} as never} />
      </GitaLanguageProvider>
    );
  });
  const row = (id: string) => tree.root.findAll((n) => n.props.testID === `reminder-family-${id}` && typeof n.props.onPress === 'function')[0];
  return { tree, tabs, navigation, off, row };
}

test('every reminder family is listed with its state, next time and a door to its own screen', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 10, 6, 0));
  try {
    mockAlarms.alarms = [
      { id: 'a', enabled: true, time: { hour: 5, minute: 30 }, repeatDays: [] },
      { id: 'b', enabled: false, time: { hour: 9, minute: 0 }, repeatDays: [] },
    ];
    mockPending.mockResolvedValue([
      { identifier: 'vrat-reminder:ekadashi:day', trigger: { type: 'date', value: new Date(2026, 11, 15, 6, 0).getTime() } },
      { identifier: 'vrat-reminder:ekadashi:advance', trigger: { type: 'date', value: new Date(2026, 11, 14, 18, 0).getTime() } },
      { identifier: 'routine-reminder:r1:2026-12-10', trigger: { type: 'date', value: new Date(2026, 11, 10, 19, 0).getTime() } },
    ]);
    const { tree, tabs, navigation, row } = renderWithNav('en');
    await flush();
    expect(['japam', 'routine', 'sankalp', 'vrat', 'muhurat', 'pitru', 'janma'].map((id) => Boolean(row(id)))).toEqual(Array(7).fill(true));
    expect(row('vrat').props.accessibilityLabel).toMatch(/^Vrat reminders, 2 active, Next · 14 Dec.*18:00$/);
    expect(row('routine').props.accessibilityLabel).toMatch(/^Daily routine, 1 active, Next · 10 Dec.*19:00$/);
    expect(row('sankalp').props.accessibilityLabel).toBe('Sankalp programs, None scheduled');
    // Japam alarms come from the saved list: one enabled, next tomorrow 05:30.
    expect(row('japam').props.accessibilityLabel).toMatch(/^Japam alarms, 1 active, Next · 11 Dec.*05:30$/);

    act(() => row('japam').props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('JapamAlarms');
    act(() => row('janma').props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('JanmaTithiList');
    act(() => row('vrat').props.onPress());
    expect(tabs.navigate).toHaveBeenCalledWith('PanchangTab', { screen: 'MyVrat', params: undefined, initial: false });
    act(() => row('routine').props.onPress());
    expect(tabs.navigate).toHaveBeenCalledWith('HomeTab', { screen: 'RoutineToday' });
    // Read-only: the screen's setters were never called by the overview.
    expect(mockPrefs.setDailyVerseEnabled).not.toHaveBeenCalled();
    expect(mockPrefs.setTimes).not.toHaveBeenCalled();
    expect(mockSetFestive).not.toHaveBeenCalled();
    act(() => tree.unmount());
  } finally {
    jest.useRealTimers();
    mockAlarms.alarms = [];
    mockPending.mockResolvedValue([]);
  }
});

test('a failed read of the pending list still shows every family; the focus listener is released', async () => {
  mockPending.mockRejectedValue(new Error('module unavailable'));
  const { tree, navigation, off, row } = renderWithNav('hi');
  await flush();
  expect(row('vrat').props.accessibilityLabel).toBe('व्रत स्मरण, कोई निर्धारित नहीं');
  expect(navigation.addListener).toHaveBeenCalledWith('focus', expect.any(Function));
  // Refocus re-reads.
  mockPending.mockResolvedValue([{ identifier: 'vrat-reminder:x', trigger: { value: Date.now() + 60_000 } }]);
  await act(async () => { (navigation.addListener.mock.calls[0] as unknown as [string, () => void])[1](); });
  await flush();
  expect(row('vrat').props.accessibilityLabel).toMatch(/^व्रत स्मरण, 1 सक्रिय, अगला · /);
  act(() => tree.unmount());
  expect(off).toHaveBeenCalledTimes(1);
  mockPending.mockResolvedValue([]);
});

test('the time rows cannot be changed while the daily verse is off, and can once it is on', async () => {
  mockPrefs.permissionStatus = 'granted';
  mockPrefs.prefs.dailyVerseEnabled = false;
  const offTree = renderWithNav('en').tree;
  await flush();
  const controls = (t: TestRenderer.ReactTestRenderer) => t.root.findAll((n) => n.props.testID === 'reminder-times-controls')[0];
  expect(controls(offTree).props).toMatchObject({ pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
  expect(offTree.root.findAll((n) => n.props.testID === 'reminder-times-off-note').length).toBeGreaterThan(0);
  act(() => offTree.unmount());

  mockPrefs.prefs.dailyVerseEnabled = true;
  const onTree = renderWithNav('en').tree;
  await flush();
  expect(controls(onTree).props).toMatchObject({ pointerEvents: 'auto', accessibilityElementsHidden: false, importantForAccessibility: 'auto' });
  expect(onTree.root.findAll((n) => n.props.testID === 'reminder-times-off-note')).toHaveLength(0);
  act(() => onTree.unmount());
  mockPrefs.prefs.dailyVerseEnabled = false;
});

test('with the daily verse off, the times stay editable while a sankalp reminder uses them', async () => {
  mockPrefs.permissionStatus = 'granted';
  mockPrefs.prefs.dailyVerseEnabled = false;
  const controls = (t: TestRenderer.ReactTestRenderer) => t.root.findAll((n) => n.props.testID === 'reminder-times-controls')[0];
  const note = (t: TestRenderer.ReactTestRenderer, id: string) => t.root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
  try {
    // The scheduler sends the sankalp reminder at times[0] whatever the daily
    // verse switch says, so locking the rows here would strand that time.
    mockSadhana.activeEnrollments = [{ programId: 'hanuman-41', status: 'active' }];
    mockSadhana.reminderProgramIds = ['hanuman-41'];
    const tree = renderWithNav('en').tree;
    await flush();
    expect(controls(tree).props).toMatchObject({ pointerEvents: 'auto', accessibilityElementsHidden: false, importantForAccessibility: 'auto' });
    expect(note(tree, 'reminder-times-off-note')).toHaveLength(0);
    expect(note(tree, 'reminder-times-sankalp-note')).toHaveLength(1);
    act(() => tree.unmount());

    // A completed or set-aside vow, or one whose reminder is off, does not use the times.
    mockSadhana.activeEnrollments = [{ programId: 'hanuman-41', status: 'active' }, { programId: 'shiva-16', status: 'completed' }];
    mockSadhana.reminderProgramIds = ['shiva-16'];
    const idle = renderWithNav('en').tree;
    await flush();
    expect(controls(idle).props).toMatchObject({ pointerEvents: 'none' });
    expect(note(idle, 'reminder-times-off-note')).toHaveLength(1);
    expect(note(idle, 'reminder-times-sankalp-note')).toHaveLength(0);
    act(() => idle.unmount());
  } finally {
    mockSadhana.activeEnrollments = [];
    mockSadhana.reminderProgramIds = [];
  }
});

