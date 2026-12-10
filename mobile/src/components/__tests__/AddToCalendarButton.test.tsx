import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import AddToCalendarButton from '@/components/AddToCalendarButton';
import type { CalendarEvent } from '@/utils/calendarExport';

const mockShareAsync = jest.fn((..._args: unknown[]) => Promise.resolve());
const mockAvailable = jest.fn(() => Promise.resolve(true));
jest.mock('expo-sharing', () => ({ isAvailableAsync: () => mockAvailable(), shareAsync: (...args: unknown[]) => mockShareAsync(...args) }));
const mockWrite = jest.fn();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache://' },
  File: class { uri: string; constructor(dir: string, name: string) { this.uri = `${dir}${name}`; } write(text: string) { mockWrite(this.uri, text); } },
}));

const EVENT: CalendarEvent = {
  uid: 'muhurat-griha-pravesh-1@vedansh.app',
  title: 'Griha Pravesh muhurat',
  when: { kind: 'timed', start: new Date('2026-12-14T09:15:00+05:30'), end: new Date('2026-12-14T10:40:00+05:30') },
};
function render(event: () => CalendarEvent | null, lang: 'en' | 'hi' | 'te' = 'en') {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<ThemeProvider><AddToCalendarButton lang={lang} slug="griha-pravesh" event={event} /></ThemeProvider>); });
  return tree;
}
const button = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll((n) => n.props.testID === 'add-to-calendar' && typeof n.props.onPress === 'function')[0];
const problem = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll((n) => n.props.testID === 'add-to-calendar-problem' && n.type === Text)[0];

beforeEach(() => { mockShareAsync.mockClear(); mockWrite.mockClear(); mockAvailable.mockReset().mockResolvedValue(true); });

test('writes one .ics file and hands it to the share sheet as a calendar file', async () => {
  const event = jest.fn(() => EVENT);
  const tree = render(event);
  expect(event).not.toHaveBeenCalled(); // built on press, not on render
  expect(button(tree).props.accessibilityLabel).toBe('Add to calendar');
  await act(async () => { button(tree).props.onPress(); });
  expect(mockWrite).toHaveBeenCalledTimes(1);
  const [uri, text] = mockWrite.mock.calls[0];
  expect(uri).toBe('cache://vedansh-griha-pravesh-2026-12-14.ics');
  expect(text).toContain('DTSTART:20261214T034500Z');
  expect(mockShareAsync).toHaveBeenCalledWith(uri, expect.objectContaining({ mimeType: 'text/calendar', UTI: 'com.apple.ical.ics' }));
  expect(problem(tree)).toBeUndefined();
  act(() => tree.unmount());
});

test('a device with no share sheet is told so, and nothing is written', async () => {
  mockAvailable.mockResolvedValue(false);
  const tree = render(() => EVENT);
  await act(async () => { button(tree).props.onPress(); });
  expect(mockWrite).not.toHaveBeenCalled();
  expect(problem(tree).props.children).toBe('Sharing is not available on this device.');
  act(() => tree.unmount());
});

test.each([
  ['a failed write', () => { mockWrite.mockImplementationOnce(() => { throw new Error('disk full'); }); return EVENT; }],
  ['an event that cannot be written honestly', () => ({ ...EVENT, when: { kind: 'timed' as const, start: EVENT.when.kind === 'timed' ? EVENT.when.end : new Date(), end: new Date(0) } })],
  ['no event yet', () => null],
])('%s is reported in the reading language, never thrown', async (_name, event) => {
  const tree = render(event, 'hi');
  await act(async () => { button(tree).props.onPress(); });
  expect(mockShareAsync).not.toHaveBeenCalled();
  expect(problem(tree).props.children).toBe('कैलेंडर फ़ाइल नहीं बन सकी। कृपया फिर प्रयास करें।');
  expect(button(tree).props.disabled).toBe(false);
  act(() => tree.unmount());
});

test('leaving while the share sheet is open updates nothing after unmount', async () => {
  let finish!: () => void;
  mockShareAsync.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  const tree = render(() => EVENT, 'te');
  expect(button(tree).props.accessibilityLabel).toBe('క్యాలెండర్‌కు జోడించండి');
  await act(async () => { button(tree).props.onPress(); });
  expect(button(tree).props.disabled).toBe(true);
  act(() => tree.unmount());
  await act(async () => { finish(); });
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
});
