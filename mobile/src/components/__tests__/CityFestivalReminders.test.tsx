import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import FestiveReminderScheduler from '../FestiveReminderScheduler';
import VratReminderScheduler from '../VratReminderScheduler';
import { getCityById, toPanchangLocation } from '@/panchang/locations';
import { setStoredObservanceYear, type StoredObservanceEntry } from '@/panchang/observanceStore';
import { getObservancesForDate, resolveObservancesForYearLive } from '@/panchang/festivalEngine';
import { resetNotificationFamiliesForTests } from '@/notifications/familyArm';

let mockLocation = toPanchangLocation(getCityById('ujjain')!, 'city');
let mockLang: 'hi' | 'en' | 'gu' | 'kn' = 'en';
let mockSystem = 'purnimant';
let mockEnabled = true;
let mockPermission = 'granted';
let mockFollows: { ruleId: string; order: number }[] = [];
let mockRejectVrat = false;
const mockDefault = { advanceDays: 0, dayOf: true, dayOfTime: { hour: 8, minute: 10 } };
const mockChoices = {};
type Slot = { identifier: string; content: { body: string; data: { ruleId: string; sourceId?: string } }; trigger: { date: Date } };
const mockPending = new Map<string, Slot>();
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [...mockPending.values()],
  cancelScheduledNotificationAsync: async (id: string) => { mockPending.delete(id); },
  scheduleNotificationAsync: async (slot: Slot) => {
    if (mockRejectVrat && slot.identifier.startsWith('vrat-')) throw Error('OS scheduling failed');
    mockPending.set(slot.identifier, slot);
    return slot.identifier;
  },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: jest.fn() }) },
  InteractionManager: { runAfterInteractions: (fn: () => void) => { fn(); return { cancel: jest.fn() }; } },
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ prefs: { festiveRemindersEnabled: mockEnabled }, permissionStatus: mockPermission, isLoading: false }),
}));
jest.mock('@/contexts/VratFollowContext', () => ({ useVratFollows: () => ({ follows: mockFollows, reminderDefault: mockDefault, isLoading: false }) }));
jest.mock('@/contexts/PanchangLocationContext', () => ({ usePanchangLocation: () => ({ location: mockLocation, isLoading: false }) }));
jest.mock('@/data/gita/language', () => ({ ...jest.requireActual('@/data/gita/language'), useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@/panchang/usePanchang', () => ({ usePanchangCalendarSystem: () => [mockSystem], usePanchangCalendarHydrated: () => true }));
jest.mock('@/panchang/observanceCache', () => ({ warmObservanceCache: async () => {} }));
jest.mock('@/panchang/useArcChoices', () => ({ useArcChoices: () => ({ choices: mockChoices, hydrated: true }) }));
jest.mock('@/panchang/pitruSmaranSolves', () => ({ hydrateSmaranSolves: async () => {}, ensurePakshaWindowAsync: async () => null, persistSmaranSolves: async () => {} }));
jest.mock('@/notifications/pitruPakshaScheduler', () => ({ cancelAllPitruPakshaReminders: async () => {}, schedulePitruPakshaReminders: async () => {} }));
jest.mock('@/notifications/notificationChannels', () => ({ ensureFamilyChannel: async () => undefined, settleAfter: (_family: string, work: Promise<unknown>) => work }));

let tree: TestRenderer.ReactTestRenderer;
const render = () => act(async () => {
  const app = <><VratReminderScheduler /><FestiveReminderScheduler /></>;
  if (tree) tree.update(app);
  else tree = TestRenderer.create(app);
});
const holi = () => [...mockPending.values()].filter(s => s.content.data.ruleId === 'holi');
test('the pending festival follows the selected Panchang city, calendar and permission', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2027, 2, 1, 12));
  resetNotificationFamiliesForTests();
  try {
    await render();
    expect(holi().map(s => s.identifier)).toEqual(['festive-reminder:holi:2027-03-22']);
    mockLocation = toPanchangLocation(getCityById('guwahati')!, 'city');
    // Simulate a previously persisted city scan arriving after selection.
    await render();
    const scanned = resolveObservancesForYearLive(2027, 'purnimant', mockLocation);
    const entries: StoredObservanceEntry[] = scanned.map(({ rule, date }) =>
      [rule.id, [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')]);
    await act(async () => setStoredObservanceYear('guwahati', 'purnimant', 2027, entries));
    // Reminders wait for both years the city warm loads.
    expect(holi().map(s => s.identifier)).toEqual(['festive-reminder:holi:2027-03-22']);
    await act(async () => setStoredObservanceYear('guwahati', 'purnimant', 2028, []));
    expect(getObservancesForDate(new Date(2027, 2, 23), 'purnimant', mockLocation).some(o => o.rule.id === 'holi')).toBe(true);
    expect(holi().map(s => s.identifier)).toEqual(['festive-reminder:holi:2027-03-23']);
    // India civil times, independent of the phone clock. Assert the exact
    // day and minute for the festival, the user's override and the advance alert.
    expect(holi()[0].trigger.date.toISOString()).toBe('2027-03-23T02:00:00.000Z'); // 07:30 IST
    expect(holi()[0].content.data.sourceId).toBe('krishna-chalisa');
    for (const [language, cityName] of [['hi', 'गुवाहाटी'], ['gu', 'ગુવાહાટી'], ['kn', 'ಗುವಾಹಾಟೀ'], ['en', 'Guwahati']] as const) {
      mockLang = language;
      await render();
      expect(holi()[0].content.body).toContain(cityName);
    }
    const otherRules = [...new Set(entries.filter(([id, date]) =>
      id !== 'holi' && date > '2027-03-01' && date <= '2027-03-30').map(([id]) => id))].slice(0, 12);
    expect(otherRules).toHaveLength(12);
    mockFollows = [...otherRules, 'holi'].map((ruleId, order) => ({ ruleId, order }));
    await render();
    expect([...mockPending.keys()].filter(id => id.startsWith('vrat-reminder'))).toHaveLength(12);
    expect([...mockPending.keys()].filter(id => id.startsWith('festive-reminder')).length).toBeLessThanOrEqual(4);
    expect(holi().map(s => s.identifier)).toEqual(['festive-reminder:holi:2027-03-23']);
    mockFollows = [{ ruleId: 'holi', order: 0 }];
    await render();
    expect(holi()).toHaveLength(1);
    expect(holi()[0].identifier).toMatch(/^vrat-.*2027-03-23/);
    expect(holi()[0].trigger.date.toISOString()).toBe('2027-03-23T02:40:00.000Z'); // 08:10 IST
    expect(holi()[0].content.body).toContain('Guwahati');
    mockDefault.advanceDays = 1;
    mockFollows = [...mockFollows];
    await render();
    const advance = holi().find(n => n.identifier.includes(':advance:'));
    expect(advance?.trigger.date.toISOString()).toBe('2027-03-22T12:30:00.000Z'); // 18:00 IST
    expect(advance?.content.body).toContain('Guwahati');
    mockDefault.advanceDays = 0;
    mockSystem = 'amanta';
    await render();
    // Until the amanta years load, the queued reminders are kept, not cancelled.
    expect(holi().map(s => s.identifier).sort()).toEqual(['vrat-reminder:holi:advance:2027-03-23', 'vrat-reminder:holi:dayOf:2027-03-23']);
    mockRejectVrat = true;
    await act(async () => {
      setStoredObservanceYear('guwahati', 'amanta', 2027, [['holi', '2027-03-24']]);
      setStoredObservanceYear('guwahati', 'amanta', 2028, []);
    });
    expect(holi().map(s => s.identifier)).toEqual(['festive-reminder:holi:2027-03-24']);
    mockEnabled = false;
    await render();
    expect(holi()).toEqual([]);
    mockEnabled = true;
    mockPermission = 'denied';
    mockRejectVrat = false;
    await render();
    expect(mockPending.size).toBe(0);
    mockPermission = 'granted';
    mockFollows = [];
    mockLocation = toPanchangLocation(getCityById('delhi')!, 'city');
    await render();
    mockLocation = toPanchangLocation(getCityById('ujjain')!, 'city');
    await render();
    await act(async () => setStoredObservanceYear('delhi', 'amanta', 2027, [['holi', '2027-03-21']]));
    expect(holi()[0].content.body).toContain('Ujjain');
    mockLocation = toPanchangLocation(getCityById('mumbai')!, 'city');
    await act(async () => {
      setStoredObservanceYear('mumbai', 'amanta', 2027, [['holi', '2027-03-22']]);
      setStoredObservanceYear('mumbai', 'amanta', 2028, []);
    });
    await render();
    expect(holi()[0].content.body).toContain('Mumbai');
    mockFollows = [{ ruleId: 'holi', order: 0 }];
    await render();
    expect(holi()[0].content.body).toContain('Mumbai');
    mockRejectVrat = true;
    mockLocation = toPanchangLocation(getCityById('ujjain')!, 'city');
    await render();
    expect(holi()[0].content.body).toContain('Ujjain');
    expect(holi().map(s => s.identifier)).toEqual(['festive-reminder:holi:2027-03-22']);
  } finally {
    act(() => tree?.unmount());
    jest.useRealTimers();
  }
}, 30000);
