import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import FestiveReminderScheduler from '../FestiveReminderScheduler';
import VratReminderScheduler from '../VratReminderScheduler';
import { getCityById, toPanchangLocation } from '@/panchang/locations';
import { setStoredObservanceYear } from '@/panchang/observanceStore';
import { resetNotificationFamiliesForTests } from '@/notifications/familyArm';
import { getReminderScope, publishReminderScope } from '@/notifications/observanceReminderScope';
import { scheduleVratReminders } from '@/notifications/vratScheduler';

// A cold start must never empty the queue a previous session armed: the
// festive family waits for the Vrat scheduler's calculation scope, and the Vrat
// family waits for the selected city's observance years.

let mockLocation = toPanchangLocation(getCityById('ujjain')!, 'city');
let mockFollows: { ruleId: string; order: number }[] = [];
let mockVratChannelFails = false;
const mockDefault = { advanceDays: 0 as const, dayOf: true, dayOfTime: { hour: 8, minute: 10 } };
const mockChoices = {};
type Slot = { identifier: string; content: { body: string; data: { ruleId: string } }; trigger: { date: Date } };
const mockPending = new Map<string, Slot>();
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [...mockPending.values()],
  cancelScheduledNotificationAsync: async (id: string) => { mockPending.delete(id); },
  scheduleNotificationAsync: async (slot: Slot) => { mockPending.set(slot.identifier, slot); return slot.identifier; },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: jest.fn() }) },
  InteractionManager: { runAfterInteractions: (fn: () => void) => { fn(); return { cancel: jest.fn() }; } },
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ prefs: { festiveRemindersEnabled: true }, permissionStatus: 'granted', isLoading: false }),
}));
jest.mock('@/contexts/VratFollowContext', () => ({ useVratFollows: () => ({ follows: mockFollows, reminderDefault: mockDefault, isLoading: false }) }));
jest.mock('@/contexts/PanchangLocationContext', () => ({ usePanchangLocation: () => ({ location: mockLocation, isLoading: false }) }));
jest.mock('@/data/gita/language', () => ({ ...jest.requireActual('@/data/gita/language'), useGitaLanguage: () => ({ lang: 'en' }) }));
jest.mock('@/panchang/usePanchang', () => ({ usePanchangCalendarSystem: () => ['purnimant'], usePanchangCalendarHydrated: () => true }));
jest.mock('@/panchang/observanceCache', () => ({ warmObservanceCache: async () => {} }));
jest.mock('@/panchang/useArcChoices', () => ({ useArcChoices: () => ({ choices: mockChoices, hydrated: true }) }));
jest.mock('@/panchang/pitruSmaranSolves', () => ({ hydrateSmaranSolves: async () => {}, ensurePakshaWindowAsync: async () => null, persistSmaranSolves: async () => {} }));
jest.mock('@/notifications/pitruPakshaScheduler', () => ({ cancelAllPitruPakshaReminders: async () => {}, schedulePitruPakshaReminders: async () => {} }));
jest.mock('@/notifications/notificationChannels', () => ({
  ensureFamilyChannel: async (family: string) => {
    if (mockVratChannelFails && family === 'vrat') throw Error('channel unavailable');
    return undefined;
  },
  settleAfter: (_family: string, work: Promise<unknown>) => work,
}));

let tree: TestRenderer.ReactTestRenderer | undefined;
const mount = (app: React.ReactElement) => act(async () => {
  if (tree) tree.update(app);
  else tree = TestRenderer.create(app);
});
const both = () => <><VratReminderScheduler /><FestiveReminderScheduler /></>;
/** Process death: the OS queue survives, every in-memory record does not. */
const coldStart = () => {
  act(() => tree?.unmount());
  tree = undefined;
  resetNotificationFamiliesForTests();
  publishReminderScope(null);
};
const ids = (prefix: string) => [...mockPending.keys()].filter(id => id.startsWith(prefix)).sort();

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(2027, 2, 1, 12));
  mockPending.clear();
  mockLocation = toPanchangLocation(getCityById('ujjain')!, 'city');
  mockFollows = [];
  mockVratChannelFails = false;
  coldStart();
});
afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('a cold start keeps the queued festival reminders until the calculation scope arrives', async () => {
  await mount(both());
  const armed = ids('festive-reminder');
  expect(armed).toContain('festive-reminder:holi:2027-03-22');

  coldStart();
  // The Vrat scheduler has not published a scope yet.
  await mount(<FestiveReminderScheduler />);
  expect(getReminderScope()).toBeNull();
  expect(ids('festive-reminder')).toEqual(armed);

  // Once the scope arrives the family is re-armed to the same plan.
  await mount(both());
  expect(ids('festive-reminder')).toEqual(armed);
});

test('a failed Vrat arm still publishes the scope, so festival reminders are armed', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockFollows = [{ ruleId: 'holi', order: 0 }];
  mockVratChannelFails = true;
  await mount(both());
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('VratReminderScheduler'), expect.any(Error));
  expect(getReminderScope()?.city.cityId).toBe('ujjain');
  // Nothing confirmed the Vrat day-of slot, so the festive notice is not suppressed.
  expect(ids('festive-reminder')).toContain('festive-reminder:holi:2027-03-22');
});

test('a saved non-Ujjain city keeps its Vrat reminders until its observance years load', async () => {
  const patna = toPanchangLocation(getCityById('patna')!, 'city');
  // Last session armed a Patna Holi reminder.
  await scheduleVratReminders([{
    ruleId: 'holi', city: patna, order: 0, nameHi: 'होली', nameEn: 'Holi',
    nextDate: new Date(2027, 2, 23), pref: mockDefault,
  }], new Date(), 'en');
  const armed = ids('vrat-reminder');
  expect(armed).toEqual(['vrat-reminder:holi:dayOf:2027-03-23']);

  coldStart();
  mockLocation = patna;
  mockFollows = [{ ruleId: 'holi', order: 0 }];
  await mount(both());
  expect(ids('vrat-reminder')).toEqual(armed);
  expect(getReminderScope()).toBeNull();

  // The current year alone is not the city's data: next year's dates are still loading.
  await act(async () => setStoredObservanceYear('patna', 'purnimant', 2027, [['holi', '2027-03-23']]));
  expect(ids('vrat-reminder')).toEqual(armed);
  expect(getReminderScope()).toBeNull();

  await act(async () => setStoredObservanceYear('patna', 'purnimant', 2028, []));
  expect(ids('vrat-reminder')).toEqual(armed);
  expect(mockPending.get(armed[0])?.content.body).toContain('Patna');
  expect(getReminderScope()?.city.cityId).toBe('patna');
});

test('switching city keeps the previous Vrat reminders until the new city is ready, then re-arms them', async () => {
  mockFollows = [{ ruleId: 'holi', order: 0 }];
  await mount(both());
  expect(ids('vrat-reminder')).toEqual(['vrat-reminder:holi:dayOf:2027-03-22']);

  mockLocation = toPanchangLocation(getCityById('kolkata')!, 'city');
  await mount(both());
  expect(ids('vrat-reminder')).toEqual(['vrat-reminder:holi:dayOf:2027-03-22']);
  expect(mockPending.get('vrat-reminder:holi:dayOf:2027-03-22')?.content.body).toContain('Ujjain');

  await act(async () => {
    setStoredObservanceYear('kolkata', 'purnimant', 2027, [['holi', '2027-03-23']]);
    setStoredObservanceYear('kolkata', 'purnimant', 2028, []);
  });
  expect(ids('vrat-reminder')).toEqual(['vrat-reminder:holi:dayOf:2027-03-23']);
  expect(mockPending.get('vrat-reminder:holi:dayOf:2027-03-23')?.content.body).toContain('Kolkata');
});
