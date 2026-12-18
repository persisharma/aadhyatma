import AsyncStorage from '@react-native-async-storage/async-storage';

// Drive the retry loop deterministically: invoke the attempt once (so fetch is
// exercised) and return a controllable outcome — no real backoff sleeps.
let mockOutcome: 'accepted' | 'retryable' | 'rejected' = 'accepted';
jest.mock('../../notifications/pushTokenPure', () => {
  const actual = jest.requireActual('../../notifications/pushTokenPure');
  return {
    __esModule: true,
    ...actual,
    runUploadWithRetry: jest.fn(async (input: { attempt: (n: number) => Promise<number | null> }) => {
      await input.attempt(1);
      return { outcome: mockOutcome, attempts: 1 };
    }),
  };
});

import { emitEvent, flushEvents, __resetAnalyticsBus } from '../eventBus';
import { sanitizeEvent, type QueuedEvent } from '../eventsPure';

const QUEUE_KEY = '@vedansh/analytics-queue';
const NOW = Date.UTC(2026, 11, 7, 12, 0, 0);

async function readQueue(): Promise<QueuedEvent[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? JSON.parse(raw) : [];
}

describe('analytics eventsPure', () => {
  it('sanitises a valid event, rejects unknown names, drops bad params', () => {
    expect(sanitizeEvent('screen_view', { screen: 'GitaReader' }, '2026-12-07', NOW)).toMatchObject({
      name: 'screen_view',
      screen: 'GitaReader',
    });
    expect(sanitizeEvent('evil', {}, '2026-12-07', NOW)).toBeNull();
    const dropped = sanitizeEvent('cta_tap', { params: { id: 'home', email: 'x@y.z' } }, '2026-12-07', NOW);
    expect(dropped?.params).toEqual({ id: 'home' }); // email key dropped
  });
});

describe('analytics eventBus', () => {
  beforeEach(async () => {
    __resetAnalyticsBus();
    await AsyncStorage.clear();
    await AsyncStorage.setItem('@vedansh/install-id', 'vd-test-install-0001');
    mockOutcome = 'accepted';
    process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY = 'test-key';
    delete process.env.EXPO_PUBLIC_EVENTS_URL; // use the pinned https default
    global.fetch = jest.fn(async () => ({ status: 204 })) as unknown as typeof fetch;
  });

  afterAll(() => {
    delete process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY;
  });

  it('delivers a banner action without media or social identifiers', async () => {
    await emitEvent('home_social', { screen: 'Home', tab: 'home', params: { action: 'instagram_tap', mediaId: '123' } }, NOW);
    const events = await readQueue();
    expect(events[0].params).toEqual({ action: 'instagram_tap' });
    await flushEvents();
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(body.events[0]).toMatchObject({ name: 'home_social', screen: 'Home', params: { action: 'instagram_tap' } });
  });

  it('queues a valid event and ignores an unknown one', async () => {
    await emitEvent('screen_view', { screen: 'Home', tab: 'home' }, NOW);
    await emitEvent('not_a_real_event', {}, NOW);
    expect(await readQueue()).toHaveLength(1);
  });

  it('is capture-only when no API key is configured', async () => {
    delete process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY;
    await emitEvent('app_open', {}, NOW);
    await flushEvents(NOW);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(await readQueue()).toHaveLength(1); // retained
  });

  it('batch-sends and clears the queue on acceptance', async () => {
    await emitEvent('app_open', {}, NOW);
    await emitEvent('screen_view', { screen: 'Home' }, NOW);
    await flushEvents(NOW);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers.authorization).toBe('Bearer test-key');
    const body = JSON.parse(init.body);
    expect(body.events).toHaveLength(2);
    expect(body.installId).toBeTruthy();
    expect(await readQueue()).toHaveLength(0);
  });

  it('retains the queue when the upload is retryable (offline / 5xx)', async () => {
    mockOutcome = 'retryable';
    await emitEvent('app_open', {}, NOW);
    await flushEvents(NOW);
    expect(await readQueue()).toHaveLength(1);
  });

  it('never throws on bad input', async () => {
    await expect(emitEvent('screen_view', { params: { bad: Symbol('x') as unknown as string } }, NOW)).resolves.toBeUndefined();
  });

  // API failure must never surface to the UI: emit/flush are fire-and-forget and
  // can only ever resolve — a down/timed-out/5xx endpoint just keeps the queue.
  it('swallows an API/network failure: flush resolves, queue is kept (UI-safe)', async () => {
    mockOutcome = 'retryable';
    global.fetch = jest.fn(async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;
    await emitEvent('app_open', {}, NOW);
    await expect(flushEvents(NOW)).resolves.toBeUndefined();
    expect(await readQueue()).toHaveLength(1); // retained for a later flush; nothing thrown
  });

  it('emit never throws even if the storage write fails', async () => {
    const spy = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    await expect(emitEvent('app_open', {}, NOW)).resolves.toBeUndefined();
    spy.mockRestore();
  });
});

it('queues only fixed low-rating reasons and never forwards an extra message', () => {
  const clean = (params: Record<string, unknown>) =>
    sanitizeEvent('rating_feedback', { params }, '2026-12-07', NOW);
  expect(clean({ stars: 1, reason: 'audio', message: 'private words' })?.params)
    .toEqual({ stars: 1, reason: 'audio' });
  expect(clean({ stars: 2, reason: 'free text' })).toBeNull();
  expect(clean({ stars: 5, reason: 'audio' })).toBeNull();
  expect(clean({ reason: 'other' })).toBeNull();
});
