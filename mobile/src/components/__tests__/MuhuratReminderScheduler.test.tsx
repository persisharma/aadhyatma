/**
 * The claim this slice makes and cannot prove from the pure planner alone:
 * a muhurat follow stores only (occasion, civil day), and the WINDOW is
 * re-derived at plan time — so changing city re-arms the notifications with
 * different times rather than replaying a stored one.
 *
 * Asserted by counting/inspecting real `scheduleNotificationAsync` calls, the
 * same reasoning as `panchangDayRouting.jest.test.ts`: "does it re-arm?" is the
 * whole question, and a test that only checked rendered output would pass just
 * as happily while firing yesterday's times forever.
 *
 * Panchang values come from the real engine — no engine mocks.
 */
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import MuhuratReminderScheduler from '@/components/MuhuratReminderScheduler';
import { MuhuratFollowProvider, followDateKey, useMuhuratFollows } from '@/contexts/MuhuratFollowContext';
import { computePanchangForDate } from '@/panchang/engine';
import { computeMuhuratDay } from '@/panchang/muhurat';
import { computeAstaFlags, evaluateDay, getEventRule } from '@/panchang/eventMuhurat';
import { __resetPanchangDayStore } from '@/panchang/panchangDayStore';
import { resetNotificationFamiliesForTests } from '@/notifications/familyArm';

const UJJAIN = {
  cityId: 'ujjain',
  labelHi: 'उज्जैन',
  labelEn: 'Ujjain',
  latitude: 23.1765,
  longitude: 75.7885,
  elevation: 494,
  source: 'default' as const,
};
// ~11° south and ~2° east of Ujjain: sunrise differs by tens of minutes, so a
// re-derived window CANNOT coincide with the stored-city one.
const BENGALURU = {
  cityId: 'bengaluru',
  labelHi: 'बेंगलुरु',
  labelEn: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  elevation: 920,
  source: 'default' as const,
};

let mockLocation: typeof UJJAIN = UJJAIN;

jest.mock('@/contexts/PanchangLocationContext', () => ({
  usePanchangLocation: () => ({ location: mockLocation }),
}));

let mockPermission = 'granted';
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: mockPermission }),
}));

jest.mock('@/data/gita/language', () => ({
  ...jest.requireActual('@/data/gita/language'),
  useGitaLanguage: () => ({ lang: 'hi' }),
}));

jest.mock('@/panchang/usePanchang', () => ({
  usePanchangCalendarSystem: () => ['purnimant', jest.fn()],
}));

const mockQueue = new Set<string>();
const mockScheduled: { identifier: string; date: Date; body: string }[] = [];
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockQueue].map(identifier => ({ identifier }))),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => { mockQueue.delete(id); }),
  scheduleNotificationAsync: jest.fn(async (req: never) => {
    const r = req as unknown as {
      identifier: string;
      content: { body: string };
      trigger: { date: Date };
    };
    mockQueue.add(r.identifier);
    mockScheduled.push({ identifier: r.identifier, date: r.trigger.date, body: r.content.body });
    return r.identifier;
  }),
}));

jest.mock('@/panchang/panchangDayCache', () => ({
  hydratePanchangDays: jest.fn(async () => undefined),
  persistPanchangDays: jest.fn(async () => undefined),
}));

/**
 * First upcoming day that grades for वाहन क्रय in BOTH cities. Anchoring on a
 * real future day keeps the fire times inside the planner's rolling window
 * whatever day the suite runs on.
 */
function firstGradedDay(): Date {
  const rule = getEventRule('vahan');
  const today = new Date();
  for (let i = 2; i < 60; i += 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const graded = [UJJAIN, BENGALURU].every((loc) => {
      const p = computePanchangForDate(d, { location: loc as never });
      const next = computePanchangForDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), {
        location: loc as never,
      });
      const m = computeMuhuratDay(p.sunrise, p.sunset, next.sunrise, d.getDay());
      const v = evaluateDay(
        rule,
        d.getTime(),
        d.getDay(),
        p,
        m,
        computeAstaFlags(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12))
      );
      return v.tier !== 'excluded' && v.windows.length > 0;
    });
    if (graded) return d;
  }
  throw new Error('no gradeable Vahan day in the next 60 — rule tables changed?');
}

const DAY = firstGradedDay();

// The cooperative calendar solve may yield longer than 40ms under the full
// suite/native-build load. Wait for the observable notice, then assert its
// contents as before; a missing notice still fails within a bounded interval.
async function waitForDayOfNotice() {
  const deadline = Date.now() + 3000;
  while (!mockScheduled.some((s) => s.identifier.includes(':dayOf:')) && Date.now() < deadline) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
  }
}

async function mount() {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <MuhuratFollowProvider>
        <MuhuratReminderScheduler />
      </MuhuratFollowProvider>
    );
  });
  await waitForDayOfNotice();
  return tree;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetPanchangDayStore();
  // Each test is a fresh app process: nothing armed yet. Within one process an
  // identical plan is deliberately not re-armed (`familyArm`).
  resetNotificationFamiliesForTests();
  mockQueue.clear();
  mockScheduled.length = 0;
  mockLocation = UJJAIN;
  mockPermission = 'granted';
  await AsyncStorage.setItem(
    '@vedansh/muhurat-follows',
    JSON.stringify([{ occasionId: 'vahan', dateKey: followDateKey(DAY), addedAt: 1 }])
  );
});

test('arms both notices for a followed day', async () => {
  const tree = await mount();
  expect(mockScheduled.map((s) => s.identifier).sort()).toEqual([
    `muhurat-reminder:vahan:advance:${followDateKey(DAY)}`,
    `muhurat-reminder:vahan:dayOf:${followDateKey(DAY)}`,
  ]);
  // The day-of body names the window — the point of a muhurat reminder.
  const dayOf = mockScheduled.find((s) => s.identifier.includes(':dayOf:'))!;
  expect(dayOf.body).toMatch(/[ऀ-ॿ]/);
  await act(async () => tree.unmount());
});

test('changing city RE-ARMS with a re-derived window, not a stored time', async () => {
  const tree = await mount();
  const ujjainDayOf = mockScheduled.find((s) => s.identifier.includes(':dayOf:'))!.date.getTime();

  mockScheduled.length = 0;
  await act(async () => {
    mockLocation = BENGALURU;
    tree.update(
      <MuhuratFollowProvider>
        <MuhuratReminderScheduler />
      </MuhuratFollowProvider>
    );
  });
  await waitForDayOfNotice();

  const bengaluruDayOf = mockScheduled.find((s) => s.identifier.includes(':dayOf:'));
  expect(bengaluruDayOf).toBeTruthy();
  // Sunrise differs between the two cities, so the clamped day-of notice must
  // move. Equality here would mean the window was persisted with the follow.
  expect(bengaluruDayOf!.date.getTime()).not.toBe(ujjainDayOf);
  await act(async () => tree.unmount());
});

test('the evening-before notice does NOT move with the city', async () => {
  // It is a wall-clock 18:00 the day before, shared with the vrat planner —
  // only the window-anchored notice is location-dependent.
  const tree = await mount();
  const ujjainAdvance = mockScheduled.find((s) => s.identifier.includes(':advance:'))!.date.getTime();

  mockScheduled.length = 0;
  await act(async () => {
    mockLocation = BENGALURU;
    tree.update(
      <MuhuratFollowProvider>
        <MuhuratReminderScheduler />
      </MuhuratFollowProvider>
    );
  });
  await waitForDayOfNotice();

  expect(mockScheduled.find((s) => s.identifier.includes(':advance:'))!.date.getTime()).toBe(ujjainAdvance);
  await act(async () => tree.unmount());
});

test('schedules nothing without notification permission', async () => {
  mockPermission = 'denied';
  const tree = await mount();
  expect(mockScheduled).toHaveLength(0);
  await act(async () => tree.unmount());
});

test('schedules nothing when the only follow is already past', async () => {
  const past = new Date();
  past.setDate(past.getDate() - 3);
  await AsyncStorage.setItem(
    '@vedansh/muhurat-follows',
    JSON.stringify([{ occasionId: 'vahan', dateKey: followDateKey(past), addedAt: 1 }])
  );
  const tree = await mount();
  expect(mockScheduled).toHaveLength(0);
  await act(async () => tree.unmount());
});

const key = '@vedansh/muhurat-follows';
const existingSlot = `muhurat-reminder:vahan:dayOf:${followDateKey(DAY)}`;

test('reload preserves the queue through failed reads, then reconciles and unfollows', async () => {
  const saved = await AsyncStorage.getItem(key);
  const staleSlot = 'muhurat-reminder:vahan:advance:2000-01-01';
  mockQueue.add(existingSlot);
  mockQueue.add(staleSlot);
  const read = jest.mocked(AsyncStorage.getItem);
  read.mockRejectedValueOnce(new Error('unreadable'));
  const listener = jest.mocked(AppState.addEventListener);
  const firstListener = listener.mock.calls.length;
  let follows!: ReturnType<typeof useMuhuratFollows>;
  function Entry() {
    follows = useMuhuratFollows();
    return <MuhuratReminderScheduler />;
  }
  let tree!: TestRenderer.ReactTestRenderer;
  async function foreground() {
    await act(async () => {
      for (const state of ['background', 'active'] as const) {
        for (const [, callback] of listener.mock.calls.slice(firstListener)) callback(state);
      }
    });
  }
  try {
    await act(async () => {
      tree = TestRenderer.create(<MuhuratFollowProvider><Entry /></MuhuratFollowProvider>);
    });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
    expect([...mockQueue]).toEqual([existingSlot, staleSlot]);
    await act(async () => follows.follow('namkaran', followDateKey(DAY)));
    expect(await AsyncStorage.getItem(key)).toBe(saved);
    read.mockRejectedValueOnce(new Error('still unreadable'));
    await foreground();
    expect([...mockQueue]).toEqual([existingSlot, staleSlot]);
    expect(mockScheduled).toHaveLength(0);
    await foreground();
    await waitForDayOfNotice();
    expect(follows.followCount).toBe(1);
    expect(mockScheduled).toHaveLength(2);
    expect(mockQueue.has(staleSlot)).toBe(false);
    expect(mockQueue.size).toBe(2);
    await act(async () => follows.unfollow('vahan', followDateKey(DAY)));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
    expect(mockQueue.size).toBe(0);
    expect(await AsyncStorage.getItem(key)).toBe('[]');
  } finally {
    await act(async () => tree?.unmount());
  }
});

test.each(['empty', 'denied'])('%s clears previously queued alerts', async mode => {
  mockQueue.add(existingSlot);
  if (mode === 'empty') await AsyncStorage.setItem(key, '[]');
  else {
    mockPermission = 'denied';
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('unreadable'));
  }
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<MuhuratFollowProvider><MuhuratReminderScheduler /></MuhuratFollowProvider>);
  });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
  expect(mockQueue.size).toBe(0);
  await act(async () => tree.unmount());
});
