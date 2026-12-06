import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Platform } from 'react-native';
import DailyBhaktiNudge from '../DailyBhaktiNudge';
const mockConfigured = jest.fn();
const mockPin = jest.fn().mockResolvedValue(true),
  mockUpdate = jest.fn(),
  mockNavigate = jest.fn();
let mockRecord: any = {
  reminderDismissedAt: Date.now(),
  widgetDismissedAt: null,
  widgetAddedAt: null,
  panchangAddedAt: null,
};
let mockPrefs: any = {
  prefs: { dailyVerseEnabled: true, times: [{ hour: 7, minute: 0 }] },
  permissionStatus: 'granted',
  canAskAgain: true,
  isLoading: false,
  setDailyVerseEnabled: jest.fn(),
};
jest.mock('@/components/QuietCompanionSheet', () => {
  const React = require('react');
  return function MockQuietSheet(p: any) { return React.createElement('QuietSheet', p, p.children); };
});
jest.mock('@/components/widgetNudgeStore', () => ({
  loadNudgeRecord: () => Promise.resolve(),
  nudgeSnapshot: () => mockRecord,
  subscribeNudge: () => () => undefined,
  updateNudge: (patch: any) => mockUpdate(patch),
  startWidgetPinFlow: (widgets: any) => mockPin(widgets),
}));
jest.mock('@/components/launchAskStore', () => ({
  localDay: () => '2026-10-31',
  useLaunchAsks: () => ({ selectionComplete: true, record: { lastDay: null } }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));
jest.mock('@/data/gita/language', () => ({
  useGitaLanguage: () => ({ lang: 'en' }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => mockPrefs,
}));
jest.mock('@/notifications/permissionState', () => ({
  readNotificationPermissionState: () =>
    Promise.resolve({ status: 'granted', canAskAgain: false }),
}));
jest.mock('@/widgets/native', () => ({
  hasWidgetHost: () => true,
  readConfiguredWidgets: () => mockConfigured(),
  readWidgetPayload: () => Promise.resolve({ kind: 'missing' }),
}));
let tree: TestRenderer.ReactTestRenderer;
async function mount(home = false) {
  await act(async () => {
    tree = TestRenderer.create(
      <DailyBhaktiNudge home={home} previewLines={['Actual verse preview']} />,
    );
  });
}
async function press(id: string) {
  await act(async () => {
    await tree.root
      .findAll(
        (n) => n.props.testID === id && typeof n.props.onPress === 'function',
      )[0]
      .props.onPress();
  });
}
beforeEach(() => {
  jest.clearAllMocks();
  mockConfigured.mockResolvedValue(null);
  mockRecord = {
    reminderDismissedAt: Date.now(),
    widgetDismissedAt: null,
    widgetAddedAt: null,
    panchangAddedAt: null,
  };
  Platform.OS = 'ios';
  mockPin.mockResolvedValue(true);
});
afterEach(() => act(() => tree?.unmount()));
test('iPhone offers the real preview pair through the Quiet companion sheet', async () => {
  await mount();
  await press('daily-bhakti-nudge-widget-action');
  const sheet = tree.root.findByType('QuietSheet' as any);
  expect(sheet.props.visible).toBe(true);
  expect(
    tree.root.findAll(
      (n) => n.props.accessibilityLabel === 'Panchang widget preview',
    ).length,
  ).toBeGreaterThan(0);
  await act(async () => sheet.props.onPrimary());
  expect(mockUpdate).toHaveBeenCalledWith(
    expect.objectContaining({
      widgetAddedAt: expect.any(Number),
      panchangAddedAt: expect.any(Number),
    }),
  );
});
test('existing verse users are offered Panchang only', async () => {
  mockRecord.widgetAddedAt = 1;
  await mount();
  await press('daily-bhakti-nudge-panchangWidget-action');
  expect(
    tree.root.findAll(
      (n) => n.props.accessibilityLabel === 'Daily verse widget preview',
    ),
  ).toHaveLength(0);
});
test('dismissal ends both widget offers', async () => {
  await mount();
  await press('daily-bhakti-nudge-widget-dismiss');
  expect(mockUpdate).toHaveBeenCalledWith({
    widgetDismissedAt: expect.any(Number),
  });
});
test('Android hands the pair to the process-owned pin flow', async () => {
  Platform.OS = 'android';
  await mount();
  await press('daily-bhakti-nudge-widget-action');
  expect(mockPin).toHaveBeenCalledWith(['verse', 'panchang']);
});
test('unsupported launchers fall back to the gallery', async () => {
  Platform.OS = 'android';
  mockPin.mockResolvedValue(false);
  await mount();
  await press('daily-bhakti-nudge-widget-action');
  expect(mockNavigate).toHaveBeenCalledWith('MoreTab', {
    screen: 'WidgetGallery',
    initial: false,
  });
});

test('Home omits registered widgets and keeps placement separate from persistent dismissal', async () => {
  mockConfigured.mockResolvedValue(new Set(['verse','panchang']));
  await mount(true);
  expect(tree.toJSON()).toBeNull();
});

test('Home sends only the absent provider to the Android placement flow', async () => {
  Platform.OS = 'android';
  mockConfigured.mockResolvedValue(new Set(['panchang']));
  await mount(true);
  await press('daily-bhakti-nudge-widget-action');
  expect(mockPin).toHaveBeenCalledWith(['verse']);
});

test('Home routes setup to reminder settings and retry to the existing schedule', async () => {
  const original = mockPrefs;
  try {
    mockRecord.reminderDismissedAt = null;
    mockPrefs = { ...original, prefs: { ...original.prefs, dailyVerseEnabled: false } };
    await mount(true);
    await press('daily-bhakti-nudge-reminder-action');
    expect(mockNavigate).toHaveBeenCalledWith('MoreTab', { screen: 'Reminders', initial: false });
    const retry = jest.fn();
    mockPrefs = { ...original, verseArmFailed: true, retryVerseSchedule: retry };
    await act(async () => tree.update(<DailyBhaktiNudge home previewLines={[]} />));
    await press('daily-bhakti-nudge-retry-action');
    expect(retry).toHaveBeenCalledTimes(1);
  } finally { mockPrefs = original; }
});

test('Home respects intentional off and widget guidance dismissal on older runtimes', async () => {
  const original = mockPrefs;
  try {
    mockPrefs = { ...original, meta: { optedOutAt: 1 }, prefs: { ...original.prefs, dailyVerseEnabled: false } };
    mockRecord.widgetDismissedAt = 1;
    await mount(true);
    expect(tree.toJSON()).toBeNull();
  } finally { mockPrefs = original; }
});

describe.each([true, false])('reminder cooldown on home=%s', home => {
  test.each([true, false])('expires from the latest actual dismissal (strip newer=%s)', async stripNewer => {
    const day = 86400000;
    const recent = Date.UTC(2026, 9, 1);
    const clock = jest.spyOn(Date, 'now').mockReturnValue(recent + 15 * day - 1);
    const original = mockPrefs;
    try {
      mockPrefs = { ...original, prefs: { ...original.prefs, dailyVerseEnabled: false },
        meta: { lastDeclinedAt: stripNewer ? recent - day : recent } };
      mockRecord.reminderDismissedAt = stripNewer ? recent : recent - day;
      mockRecord.widgetDismissedAt = recent;
      await mount(home);
      expect(tree.toJSON()).toBeNull();
      clock.mockReturnValue(recent + 15 * day);
      await act(async () => tree.update(<DailyBhaktiNudge home={home} previewLines={[]} />));
      expect(tree.root.findAll(n => n.props.testID === 'daily-bhakti-nudge-reminder-action').length).toBeGreaterThan(0);
      mockPrefs.meta.optedOutAt = recent - day;
      await act(async () => tree.update(<DailyBhaktiNudge home={home} previewLines={[]} />));
      expect(tree.toJSON()).toBeNull();
    } finally { mockPrefs = original; clock.mockRestore(); }
  });
});

test('Home recovery respects a strip dismissal until expiry and ignores the automatic revoke stamp', async () => {
  const original = mockPrefs;
  const now = Date.now();
  try {
    mockPrefs = { ...original, permissionStatus: 'denied', canAskAgain: false,
      prefs: { ...original.prefs, dailyVerseEnabled: false },
      meta: { versePermissionRevoked: true, lastDeclinedAt: now } };
    mockRecord.widgetDismissedAt = now;
    mockRecord.reminderDismissedAt = now;
    await mount(true);
    expect(tree.toJSON()).toBeNull();
    mockRecord.reminderDismissedAt = now - 16 * 86400000;
    await act(async () => tree.update(<DailyBhaktiNudge home previewLines={[]} />));
    expect(tree.root.findAll(n => n.props.testID === 'daily-bhakti-nudge-reminderBlocked-action').length).toBeGreaterThan(0);
  } finally { mockPrefs = original; }
});
