import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import EkadashiJourney from '../study/EkadashiJourney';
import ReminderCentre from '../study/ReminderCentre';
import { TimelineStep } from '../study/Panel';
import { getRuleById } from '@/panchang/vratCatalog';
import { adjacent } from '@/panchang/vratJourney';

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
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [
    { identifier: 'daily-verse:a', content: { title: 'Daily verse', data: { fireAt: Date.now() + 60000 } } },
    { identifier: 'daily-verse:b', content: { title: 'Daily verse', data: { fireAt: Date.now() + 120000 } } },
  ],
}));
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
      blocked={false}
      daily
      festive={false}
      edit={jest.fn()}
      alarms={jest.fn()}
      retry={jest.fn()}
    />,
  );
  expect(textOf(tree).match(/Daily verse/g)).toHaveLength(1);
  expect(tree.root.findByProps({ testID: 'next-alert-time' }).props.children).toMatch(/\d\d:\d\d/);
  act(() => tree.root.findByProps({ testID: 'show-queue' }).props.onPress());
  expect(textOf(tree)).toContain('Vrat');
  act(() => tree.unmount());
});
