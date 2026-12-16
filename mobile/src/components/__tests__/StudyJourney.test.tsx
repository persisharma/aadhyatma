import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, StyleSheet } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { CityTime } from '../study/CalendarPanels';
import { recordSchedule } from '@/notifications/scheduleAudit';
import EkadashiJourney from '../study/EkadashiJourney';
import ReminderCentre from '../study/ReminderCentre';
import { TimelineStep } from '../study/Panel';
import { getRuleById } from '@/panchang/vratCatalog';
import { adjacent } from '@/panchang/vratJourney';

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
jest.mock('@/contexts/PanchangLocationContext', () => ({
  usePanchangLocation: () => ({ location: { labelEn: 'Ujjain', labelHi: 'उज्जैन' } }),
}));
jest.mock('../OccasionInlineArtwork', () => () => null);
jest.mock('@/contexts/VratFollowContext', () => ({
  useVratFollows: () => ({
    follows: [{ ruleId: 'mokshada-ekadashi', reminder: { dayOf: true, advanceDays: 0 } }],
    reminderDefault: { dayOf: true, advanceDays: 1 },
  }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({
    permissionStatus: 'denied',
    canAskAgain: false,
    isLoading: false,
  }),
}));
const mockRead = jest.fn(async () => [
  { identifier: 'daily-verse:a', content: { title: 'Daily verse', data: { fireAt: Date.now() + 60000 } } },
  { identifier: 'daily-verse:b', content: { title: 'Daily verse', data: { fireAt: Date.now() + 120000 } } },
]);
jest.mock('expo-notifications', () => ({ getAllScheduledNotificationsAsync: () => mockRead() }));
async function render(child: React.ReactNode) {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <GitaLanguageProvider initialLang="en">{child}</GitaLanguageProvider>
      </ThemeProvider>,
    );
  });
  return tree;
}
const textOf = (tree: TestRenderer.ReactTestRenderer) =>
  tree.root
    .findAllByType(Text)
    .map((n) => [n.props.children].flat().join(''))
    .join(' ');

test.each([-1, 0, 1])(
  'only one active Ekadashi stage, real actions and denied permission at offset %i',
  async (offset) => {
    const date = new Date(2026, 11, 20);
    const read = jest.fn(),
      guide = jest.fn();
    const tree = await render(
      <EkadashiJourney
        rule={getRuleById('mokshada-ekadashi')!}
        date={date}
        today={adjacent(date, offset)}
        place="Ujjain"
        item={
          {
            windows: [{ start: new Date('2026-12-21T01:33:00Z'), end: new Date('2026-12-21T03:42:30Z') }],
          } as never
        }
        read={read}
        guide={guide}
        enabled
      />,
    );
    const steps = tree.root.findAllByType(TimelineStep);
    expect(steps.map((x) => x.props.selected)).toEqual([-1, 0, 1].map((day) => day === offset));
    expect(textOf(tree)).toContain('07:03 – 09:12');
    expect(textOf(tree)).toContain('Notifications blocked');
    expect(tree.root.findByProps({ testID: 'vrat-permission-notice' })).toBeTruthy();
    const actions = tree.root.findByProps({ testID: 'ekadashi-actions' });
    expect(steps[1].findAllByProps({ testID: 'ekadashi-actions' })).toHaveLength(0);
    expect(StyleSheet.flatten(actions.props.style)).toMatchObject({ flexDirection: 'row', alignItems: 'stretch' });
    expect(actions.findAllByProps({ paired: true })).toHaveLength(2);
    for (const label of ['How to observe', 'Read katha']) {
      act(() =>
        tree.root.findAll((n) => n.props.accessibilityLabel === label && n.props.onPress)[0].props.onPress(),
      );
    }
    expect(guide).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  },
);
test('next alert shows the time and title once and expands to show the queue', async () => {
  const tree = await render(
    <ReminderCentre
      times={[{ hour: 7, minute: 0 }]}
      practice={jest.fn()}
      editFestive={jest.fn()}
      blocked={false}
      daily
      festive={false}
      edit={jest.fn()}
      alarms={jest.fn()}
      retry={jest.fn()}
    />,
  );
  const summary = tree.root.findByProps({ testID: 'reminder-headline' });
  expect(
    summary.findAllByType(Text).filter((n) => [n.props.children].flat().join('').includes('Daily verse')),
  ).toHaveLength(1);
  expect(textOf(tree)).toContain('Daily verse scheduled through');
  expect(tree.root.findByProps({ testID: 'reminder-daily-value' }).props.children).toBe('Queued');
  expect(tree.root.findByProps({ testID: 'next-alert-time' }).props.children).toMatch(/\d\d:\d\d/);
  act(() => tree.root.findByProps({ testID: 'show-queue' }).props.onPress());
  expect(textOf(tree)).toContain('Vrat');
  act(() => tree.unmount());
});

test('updates a saved time before its new OS queue is available, ignores stale slots and recovers', async () => {
  jest.useFakeTimers();
  const slot = (hhmm: string) => ({
    identifier: 'daily-verse:2026-12-14:' + hhmm,
    content: { title: 'Daily verse', data: { fireAt: Date.now() + 60000 } },
  });
  mockRead
    .mockResolvedValueOnce([slot('0700')])
    .mockResolvedValueOnce([slot('0700')])
    .mockRejectedValueOnce(new Error('read failed'))
    .mockResolvedValueOnce([slot('0800')]);
  const renderAt = (hour: number) => (
    <ReminderCentre
      daily
      blocked={false}
      festive={false}
      times={[{ hour, minute: 0 }]}
      practice={jest.fn()}
      editFestive={jest.fn()}
      edit={jest.fn()}
      alarms={jest.fn()}
      retry={jest.fn()}
    />
  );
  const tree = await render(renderAt(7));
  const status = () => tree.root.findByProps({ testID: 'reminder-daily-value' }).props.children;
  try {
    expect(status()).toBe('Queued');
    await act(async () =>
      tree.update(
        <ThemeProvider>
          <GitaLanguageProvider initialLang="en">{renderAt(8)}</GitaLanguageProvider>
        </ThemeProvider>,
      ),
    );
    expect(status()).toBe('On');
    expect(textOf(tree)).toContain('08:00');
    expect(tree.root.findAllByProps({ testID: 'next-alert-time' })).toHaveLength(0);
    await act(async () => {
      recordSchedule('daily-verse', false);
      jest.advanceTimersByTime(360);
    });
    expect(status()).toBe('Try again');
    expect(textOf(tree)).toContain('Cannot verify schedule');
    await act(async () => {
      recordSchedule('daily-verse', true);
      jest.advanceTimersByTime(360);
    });
    expect(status()).toBe('Queued');
  } finally {
    act(() => tree.unmount());
    recordSchedule('daily-verse', true);
    jest.useRealTimers();
  }
});
test('city and phone use the same dark right-aligned clock face and approved artwork', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-13T13:16:00Z'));
  const tree = await render(<CityTime close={jest.fn()} change={jest.fn()} />);
  try {
    const city = tree.root.findByProps({ testID: 'city-clock-value' });
    const phone = tree.root.findByProps({ testID: 'phone-clock-value' });
    expect(city.props.children).toBe('18:46');
    const d = new Date();
    expect(phone.props.children).toBe(
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
    );
    expect(StyleSheet.flatten(city.props.style)).toEqual(StyleSheet.flatten(phone.props.style));
    expect(StyleSheet.flatten(city.props.style)).toMatchObject({ textAlign: 'right', fontSize: 24 });
    expect(tree.root.findByProps({ testID: 'phone-clock' }).props.icon).toBe('phone');
    for (const name of ['city', 'sunrise', 'practice'])
      expect(tree.root.findByProps({ testID: 'card-art-' + name })).toBeDefined();
  } finally {
    act(() => tree.unmount());
    jest.useRealTimers();
  }
});
