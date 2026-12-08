import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Platform, Switch } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { SadhanaProvider } from '@/contexts/SadhanaContext';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import { resetNotificationFamiliesForTests } from '@/notifications/familyArm';
import { resetNotificationChannelsForTests } from '@/notifications/notificationChannels';
import SadhanaProgramDetailScreen from '@/screens/SadhanaProgramDetailScreen';
import SadhanaReminderScheduler from '@/components/SadhanaReminderScheduler';

const mockPending = new Set<string>();
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: jest.fn(),
  getAllScheduledNotificationsAsync: async () => [...mockPending].map(identifier => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => { mockPending.delete(id); },
  scheduleNotificationAsync: async ({ identifier }: { identifier: string }) => {
    mockPending.add(identifier);
    return identifier;
  },
}));
const mockSettings = { prefs: { times: [{ hour: 7, minute: 0 }] }, permissionStatus: 'granted' };
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => mockSettings,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: React.PropsWithChildren) => children,
}));
jest.mock('@/components/BackgroundLayer', () => () => null);

const programId = 'hanuman-41';
const unrelated = 'routine-reminder:morning:2026-12-08';
const originalOS = Platform.OS;
let tree: TestRenderer.ReactTestRenderer;
const languages: Lang[] = ['hi', 'en', 'gu', 'kn'];
const cases = languages.flatMap(lang => ['M', 'L'].map(size => ({ lang, size })));

beforeEach(async () => {
  Platform.OS = 'android';
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 8, 6));
  jest.mocked(Notifications.setNotificationChannelAsync).mockReset();
  resetNotificationChannelsForTests();
  resetNotificationFamiliesForTests();
  mockPending.clear();
  mockPending.add(unrelated);
  await AsyncStorage.clear();
  await AsyncStorage.setItem('@vedansh/sadhana', JSON.stringify([
    { programId, startedOn: '2026-12-07', status: 'active', completedDays: {} },
  ]));
});

afterEach(() => {
  act(() => tree?.unmount());
  Platform.OS = originalOS;
  jest.useRealTimers();
});

it.each(cases)('keeps a reminder off after delayed Android channel setup ($lang, $size)', async ({ lang, size }) => {
  let finishChannel!: () => void;
  jest.mocked(Notifications.setNotificationChannelAsync).mockImplementationOnce(
    () => new Promise(resolve => { finishChannel = () => resolve(null); }),
  );
  await AsyncStorage.setItem('@vedansh/font-scale', size);
  await act(async () => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <FontScaleProvider><ThemeProvider><SadhanaProvider>
          <SadhanaReminderScheduler />
          <SadhanaProgramDetailScreen
            navigation={{} as never}
            route={{ key: 'detail', name: 'SadhanaProgramDetail', params: { programId } }}
          />
        </SadhanaProvider></ThemeProvider></FontScaleProvider>
      </GitaLanguageProvider>,
    );
  });

  const toggle = () => tree.root.findByType(Switch);
  const setReminder = (on: boolean) => act(async () => { toggle().props.onValueChange(on); });
  expect(toggle().props.value).toBe(false);
  await setReminder(true);
  expect(toggle().props.value).toBe(true);
  expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledTimes(1);
  await setReminder(false);
  expect(toggle().props.value).toBe(false);
  expect(await AsyncStorage.getItem('@vedansh/sadhana-reminders')).toBe('[]');
  await act(async () => { finishChannel(); });
  expect([...mockPending]).toEqual([unrelated]);

  // A later, deliberate opt-in still arms today's 07:00 reminder. Off cancels
  // the full window without disturbing another family's queued reminder.
  await setReminder(true);
  expect(mockPending.has('sadhana-reminder:hanuman-41:2026-12-08')).toBe(true);
  await setReminder(false);
  expect([...mockPending]).toEqual([unrelated]);
});
