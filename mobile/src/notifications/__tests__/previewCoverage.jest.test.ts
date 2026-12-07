import { Platform } from 'react-native';
import { scheduleDailyVerseRollingWindow, cancelAllDailyVerseNotifications } from '../scheduler';
import { resetNotificationFamiliesForTests } from '../familyArm';
import { formatNotificationContent } from '../pure';
import { resolveNotificationTarget } from '../deepLink';
import { findVerse } from '@/data/versePool';
import { toDateKey } from '../seed';

type Slot = { identifier: string; trigger: { date: Date }; content: {
  title: string; body: string; data: { type: string; dateKey: string; sourceId: string; verseIndex: number; chapter?: number }
} };
const mockQueue = new Map<string, Slot>();
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [...mockQueue.values()],
  cancelScheduledNotificationAsync: async (id: string) => mockQueue.delete(id),
  scheduleNotificationAsync: async (s: Slot) => mockQueue.set(s.identifier, s),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('../notificationChannels', () => ({
  ensureFamilyChannel: async () => 'dailyVerse',
  settleAfter: (_family: string, pending: Promise<unknown>) => pending,
}));
jest.mock('@react-navigation/native', () => ({ createNavigationContainerRef: () => ({}) }));

test.each(['android', 'ios'])('%s rotating previews, late taps and preserved queues', async os => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
  mockQueue.clear();
  resetNotificationFamiliesForTests();
  mockQueue.set('routine-reminder:test', { identifier: 'routine-reminder:test' } as Slot);
  const start = new Date(2026, 9, 25);
  for (const count of [1, 2, 3, 4]) {
    const times = [7, 12, 17, 21].slice(0, count).map(hour => ({ hour, minute: 15 }));
    const prefs = { enabled: true, times };
    await scheduleDailyVerseRollingWindow(prefs, start, 'en', {}, true);
    const oldQueue = [...mockQueue.entries()];
    resetNotificationFamiliesForTests();
    await scheduleDailyVerseRollingWindow(prefs, start, 'en', {}, true);
    expect([...mockQueue.entries()]).toEqual(oldQueue);
    const slots = [...mockQueue.values()].filter(s => s.identifier.startsWith('daily-verse'));
    const days = (os === 'ios' ? [20,10,6,5] : [30,30,21,16])[count - 1];
    expect(slots).toHaveLength(days * count);
    for (const slot of slots) {
      const { dateKey, sourceId, verseIndex, chapter } = slot.content.data;
      const date = slot.trigger.date;
      expect(dateKey).toBe(toDateKey(date));
      expect(times).toContainEqual({ hour: date.getHours(), minute: date.getMinutes() });
      const verse = findVerse(sourceId, verseIndex, chapter)!;
      expect(slot.content).toMatchObject(formatNotificationContent(verse, 'en'));
      expect(resolveNotificationTarget(slot.content.data)).toEqual({ tab: 'DailyBhaktiTab',
        params: { sourceId, verseIndex, ...(chapter != null ? {chapter} : {}) } });
    }
    for (const day of [60, 90]) {
      const target = new Date(2026, 9, 25 + day - 1);
      expect(slots.filter(s => toDateKey(s.trigger.date) === toDateKey(target))).toHaveLength(0);
    }
  }
  await cancelAllDailyVerseNotifications();
  expect([...mockQueue.keys()]).toEqual(['routine-reminder:test']);
});
