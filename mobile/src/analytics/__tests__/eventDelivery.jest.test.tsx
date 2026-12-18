import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act } from 'react-test-renderer';
import AnalyticsFlusher from '../../components/AnalyticsFlusher';
import { __resetAnalyticsBus, emitEvent, flushEvents } from '../eventBus';
import { PAGE_SIZE } from '../eventQueue';
import { MAX_BATCH, type QueuedEvent } from '../eventsPure';

jest.mock('@/utils/runWhenIdle', () => ({
  runWhenIdle: (fn: () => void) => {
    fn();
    return { cancel: jest.fn() };
  },
}));

const QUEUE_KEY = '@vedansh/analytics-queue';
const NOW = Date.UTC(2026, 11, 7, 12);
const fetchMock = jest.fn();
const originalFetch = global.fetch;
const originalKey = process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY;

async function saved(): Promise<QueuedEvent[]> {
  return JSON.parse((await AsyncStorage.getItem(QUEUE_KEY)) ?? '[]');
}

function sent(): QueuedEvent[][] {
  return fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).events);
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  __resetAnalyticsBus();
  await AsyncStorage.clear();
  await AsyncStorage.setItem('@vedansh/install-id', 'vd-test-install-0001');
  process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY = 'test-key';
  global.fetch = fetchMock.mockReset().mockResolvedValue({ status: 204 });
});

afterEach(() => {
  global.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY;
  else process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY = originalKey;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it.each([401, 403, 404])('keeps cold-start events through HTTP %i, retries once after cooldown', async status => {
  fetchMock.mockResolvedValueOnce({ status });
  let tree: TestRenderer.ReactTestRenderer | undefined;
  try {
    await act(async () => { tree = TestRenderer.create(<AnalyticsFlusher />); });
    const first = sent()[0];
    const pendingAfterError = await saved();
    // Use the shipping 10-second interval. 29 ticks must leave the batch alone.
    await jest.advanceTimersByTimeAsync(290_000);
    const requestsBeforeRetry = fetchMock.mock.calls.length;
    await jest.advanceTimersByTimeAsync(10_000);
    const pendingAfterSuccess = await saved();
    await jest.advanceTimersByTimeAsync(30_000);
    expect({
      emitted: first.map(event => event.name),
      pendingAfterError: pendingAfterError.length,
      requestsBeforeRetry,
      acceptedEvents: sent().slice(1).flat().length,
      pendingAfterSuccess: pendingAfterSuccess.length,
      totalRequests: fetchMock.mock.calls.length,
    }).toEqual({
      emitted: ['app_start', 'app_open'],
      pendingAfterError: 2,
      requestsBeforeRetry: 1,
      acceptedEvents: 2,
      pendingAfterSuccess: 0,
      totalRequests: 2,
    });
    expect(pendingAfterError).toEqual(first);
    expect(sent()[1]).toEqual(first);
  } finally {
    act(() => tree?.unmount());
  }
});

it('recovers saved events on cold restart and does not replay a confirmed batch', async () => {
  fetchMock.mockResolvedValueOnce({ status: 404 });
  await emitEvent('screen_view', { screen: 'Home' });
  await flushEvents();
  __resetAnalyticsBus();
  await Promise.all([flushEvents(), flushEvents()]);
  __resetAnalyticsBus();
  await flushEvents();
  expect(sent()).toEqual([[expect.objectContaining({ screen: 'Home' })], sent()[0]]);
  expect(await saved()).toEqual([]);
});

it('treats a 200 partial-acceptance body as delivered: sent once, removed, next batch follows', async () => {
  // The backend answers 200 { accepted, rejected: [{ index, name, reason }] } when
  // it skips some events. A complete receipt ends the batch without replaying valid siblings.
  const events = Array.from({ length: MAX_BATCH + 1 }, (_, at) => ({
    name: 'app_open', dayKey: '2026-12-07', at,
  }));
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(events));
  const json = jest.fn(async () => ({
    accepted: MAX_BATCH - 1,
    rejected: [{ index: 0, name: 'app_open', reason: 'invalid_timestamp' }],
  }));
  fetchMock.mockResolvedValueOnce({ status: 200, ok: true, json });
  await flushEvents();
  expect(sent().map(batch => batch.length)).toEqual([MAX_BATCH, 1]);
  expect(await saved()).toEqual([]);
});

it.each([400, 413, 422])('discards a payload rejected with %i and advances to later events', async status => {
  const events = Array.from({ length: MAX_BATCH + 1 }, (_, at) => ({
    name: 'app_open', dayKey: '2026-12-07', at,
  }));
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(events));
  fetchMock.mockResolvedValueOnce({ status });
  await flushEvents();
  expect(sent().map(batch => batch.length)).toEqual([MAX_BATCH, 1]);
  expect(await saved()).toEqual([]);
});

it.each([408, 425, 429, 503, null])('retains events after exhausting transient retries (%s)', async status => {
  if (status === null) fetchMock.mockRejectedValue(new Error('offline'));
  else fetchMock.mockResolvedValue({ status });
  await emitEvent('app_open');
  const flush = flushEvents();
  await jest.advanceTimersByTimeAsync(15_000);
  await flush;
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(await saved()).toEqual(sent()[0]);
  fetchMock.mockResolvedValue({ status: 201 });
  await flushEvents();
  expect(await saved()).toEqual([]);
});

it('preserves new arrivals on a separate page during a full-page upload', async () => {
  const events = Array.from({ length: PAGE_SIZE }, (_, at) => ({
    name: 'app_open', dayKey: '2026-12-07', at,
  }));
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(events));
  let finish!: (response: { status: number }) => void;
  const started = new Promise<void>(resolve => {
    fetchMock.mockImplementationOnce(() => new Promise(done => { finish = done; resolve(); }));
  });
  const flush = flushEvents();
  await started;
  const overlapping = flushEvents();
  await emitEvent('screen_view', { screen: 'Home' });
  expect(await saved()).toHaveLength(PAGE_SIZE);
  finish({ status: 204 });
  await Promise.all([flush, overlapping]);
  expect(sent().flat().map(event => event.at)).toEqual([...events.map(e => e.at), NOW]);
  expect(await saved()).toEqual([]);
});

it('shares cold hydration between two emitters and a flush', async () => {
  const previous = { name: 'screen_view', screen: 'Saved', dayKey: '2026-12-06', at: NOW - 1 };
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify([previous]));
  const getItem = jest.spyOn(AsyncStorage, 'getItem');
  getItem.mockClear();
  await Promise.all([emitEvent('app_start'), emitEvent('app_open'), flushEvents()]);
  expect(getItem.mock.calls.filter(([key]) => key === QUEUE_KEY)).toHaveLength(1);
  expect(sent().flat().map(event => event.name)).toEqual(['screen_view', 'app_start', 'app_open']);
  expect(await saved()).toEqual([]);
});

it('leaves saved events on disk when hydration fails and delivers them on the next flush', async () => {
  await emitEvent('app_open');
  __resetAnalyticsBus();
  jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('read failed'));
  await emitEvent('app_start');
  expect((await saved()).map(event => event.name)).toEqual(['app_open']);
  await flushEvents();
  expect(sent().flat().map(event => event.name)).toEqual(['app_open', 'app_start']);
  expect(await saved()).toEqual([]);
});

it('replays a long outage in order after restart, preserving times and new arrivals', async () => {
  const backlog = Array.from({ length: PAGE_SIZE }, (_, index) => ({
    name: 'screen_view', screen: 'RoutineCreate', dayKey: '2026-12-06', at: NOW - 86400000 + index,
  }));
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(backlog));
  fetchMock.mockResolvedValue({ status: 503 });
  const failed = flushEvents();
  await jest.advanceTimersByTimeAsync(15000);
  await failed;
  await Promise.all(Array.from({ length: PAGE_SIZE + 2 }, (_, i) =>
    emitEvent('rating_prompt_shown', {}, NOW + i)));
  __resetAnalyticsBus();
  fetchMock.mockReset().mockResolvedValue({ status: 204 });
  await flushEvents();
  const delivered = sent().flat();
  expect(delivered).toHaveLength(PAGE_SIZE * 2 + 2);
  expect(delivered.slice(0, PAGE_SIZE)).toEqual(backlog);
  expect(delivered.slice(PAGE_SIZE).map(e => e.at)).toEqual(
    Array.from({ length: PAGE_SIZE + 2 }, (_, i) => NOW + i));
  expect(sent().every(batch => batch.length <= MAX_BATCH)).toBe(true);
  __resetAnalyticsBus();
  await flushEvents();
  expect(sent().flat()).toHaveLength(delivered.length);
});

it('retries immediately on resume even when the background request is still failing', async () => {
  let change!: (state: AppStateStatus) => void;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_name, handler) => {
    change = handler as typeof change;
    return { remove: jest.fn() } as ReturnType<typeof AppState.addEventListener>;
  });
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(<AnalyticsFlusher />); });
  try {
    await act(async () => { change('active'); });
    fetchMock.mockClear();
    await emitEvent('screen_view', { screen: 'RoutineAddItems' });
    let finish!: (response: {status: number}) => void;
    fetchMock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await act(async () => { change('background'); });
    await act(async () => { change('active'); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => { finish({ status: 404 }); });
    expect(sent()[1].map(e => e.name)).toEqual(['screen_view', 'app_foreground']);
    expect(await saved()).toEqual([]);
  } finally {
    act(() => tree.unmount());
  }
});

it('retains events through a maintenance page returned as HTTP 200', async () => {
  await emitEvent('widget_add_tap');
  fetchMock.mockResolvedValueOnce({ status: 200, json: async () => { throw new Error('HTML'); } });
  await flushEvents();
  expect(await saved()).toEqual(sent()[0]);
  __resetAnalyticsBus();
  await flushEvents();
  expect(sent()[1]).toEqual(sent()[0]);
  expect(await saved()).toEqual([]);
});

it('resumes the unacknowledged suffix across page boundaries after a second outage', async () => {
  const events = Array.from({ length: PAGE_SIZE }, (_, at) => ({
    name: 'screen_view', screen: 'RoutineToday', dayKey: '2026-12-07', at,
  }));
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(events));
  await emitEvent('widget_add_tap');
  fetchMock.mockResolvedValueOnce({ status: 204 }).mockResolvedValue({ status: 503 });
  const flush = flushEvents();
  await jest.advanceTimersByTimeAsync(15000);
  await flush;
  __resetAnalyticsBus();
  fetchMock.mockReset().mockResolvedValue({ status: 204 });
  await emitEvent('app_foreground');
  await flushEvents();
  expect(sent().flat()).toEqual([
    ...events.slice(MAX_BATCH),
    expect.objectContaining({ name: 'widget_add_tap' }),
    expect.objectContaining({ name: 'app_foreground' }),
  ]);
  expect((await AsyncStorage.getAllKeys()).filter(k => k.startsWith(QUEUE_KEY))).toEqual([]);
});

it('retries a failed local write without losing or duplicating the earlier event', async () => {
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('temporarily unavailable'));
  await emitEvent('rating_prompt_shown');
  await emitEvent('in_app_sentiment', { params: { value: 'positive' } });
  __resetAnalyticsBus();
  await flushEvents();
  expect(sent().flat().map(e => e.name)).toEqual(['rating_prompt_shown', 'in_app_sentiment']);
});

it.each([200, 202])('does not remove a batch on an incomplete HTTP %i acknowledgement', async status => {
  await emitEvent('widget_add_tap');
  fetchMock.mockResolvedValueOnce({ status, json: async () => ({ accepted: 0, rejected: [] }) });
  await flushEvents();
  expect(await saved()).toEqual(sent()[0]);
});
