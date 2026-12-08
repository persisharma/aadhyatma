/**
 * Analytics event bus: an offline-first queue that batches events to the
 * self-hosted `/api/mobile/events` endpoint.
 *
 * Contract (same discipline as the heartbeat / push registrar):
 * - **Never throws, never blocks, never prompts.** Every path is wrapped; the
 *   only cost on a hot path is an AsyncStorage write.
 * - **Capture-only until configured.** With no endpoint+key the queue persists
 *   on device and nothing leaves it.
 * - Remove accepted batches and explicit payload rejections. Retain events on
 *   transport failures and configuration errors so a later flush can deliver them.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { dayKeyFromDate } from '../notifications/deviceHeartbeatPure';
import {
  isPushRegistryConfigured,
  isUsableInstallId,
  resolveApiKey,
  runUploadWithRetry,
  INSTALL_ID_KEY,
  PUSH_SYNC_TIMEOUT_MS,
} from '../notifications/pushTokenPure';
import {
  buildBatchBody,
  enqueueCapped,
  sanitizeEvent,
  MAX_BATCH,
  MAX_QUEUE,
  type EventFields,
  type QueuedEvent,
} from './eventsPure';

const QUEUE_KEY = '@vedansh/analytics-queue';
const CONFIG_RETRY_DELAY_MS = 5 * 60_000;
/** Pinned default; overridable per build via EXPO_PUBLIC_EVENTS_URL. */
const DEFAULT_EVENTS_ENDPOINT = 'https://api.incardible.in/api/mobile/events';

let queue: QueuedEvent[] = [];
let loading: Promise<void> | null = null;
let retryAfter = 0;
let flushing: Promise<void> | null = null;

/** jest-safe app version read (expo-constants is kept out of static graphs). */
function readAppVersion(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const version = require('expo-constants')?.default?.expoConfig?.version;
    return typeof version === 'string' && version !== '' ? version : 'unknown';
  } catch {
    return 'unknown';
  }
}

function resolveEndpoint(): string | null {
  const fromEnv = process.env.EXPO_PUBLIC_EVENTS_URL;
  if (isPushRegistryConfigured(fromEnv ?? null)) return (fromEnv as string).trim();
  if (isPushRegistryConfigured(DEFAULT_EVENTS_ENDPOINT)) return DEFAULT_EVENTS_ENDPOINT;
  return null;
}

function loadQueue(): Promise<void> {
  // Mount emits and flushes concurrently. All callers must hydrate the same snapshot.
  if (!loading) {
    loading = AsyncStorage.getItem(QUEUE_KEY).then(raw => {
      try {
        const parsed = raw ? JSON.parse(raw) : [];
        queue = Array.isArray(parsed) ? parsed.slice(-MAX_QUEUE) : [];
      } catch {
        queue = []; // Unreadable JSON cannot be replayed.
      }
    }, error => {
      loading = null;
      throw error; // Leave saved events intact and retry the read on the next call.
    });
  }
  return loading;
}

async function persist(): Promise<void> {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Non-fatal: the next emit re-persists.
  }
}

/** Queue one event. Never throws. A no-op for an unknown event name. */
export async function emitEvent(
  name: string,
  fields: EventFields = {},
  now: number = Date.now()
): Promise<void> {
  try {
    await loadQueue();
    const event = sanitizeEvent(name, fields, dayKeyFromDate(new Date(now)), now);
    if (!event) return;
    queue = enqueueCapped(queue, event);
    await persist();
  } catch {
    // Analytics must never break a caller.
  }
}

async function postBatch(
  endpoint: string,
  apiKey: string,
  body: string,
  installId: string
): Promise<'remove' | 'retry' | 'defer'> {
  let payloadRejected = false;
  const { outcome } = await runUploadWithRetry({
    attempt: async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), PUSH_SYNC_TIMEOUT_MS);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${apiKey}`,
          },
          body,
          signal: controller.signal,
        });
        // 400 (invalid), 413 (too large), 422 (unprocessable) describe the body.
        // An auth or route rejection says nothing about the events themselves.
        payloadRejected = res.status === 400 || res.status === 413 || res.status === 422;
        return typeof res.status === 'number' ? res.status : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
    sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
    installId,
  });
  if (outcome === 'accepted' || payloadRejected) return 'remove';
  return outcome === 'retryable' ? 'retry' : 'defer';
}

/** Flush queued events in batches. Never throws. Collapses concurrent callers. */
export async function flushEvents(now: number = Date.now()): Promise<void> {
  if (flushing) return flushing;
  if (now < retryAfter) return;
  flushing = (async () => {
    try {
      await loadQueue();
      if (queue.length === 0) return;
      const endpoint = resolveEndpoint();
      const apiKey = resolveApiKey(process.env.EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY);
      if (!endpoint || !apiKey) return; // capture-only
      // Read the install id straight from storage (pure key, no expo-crypto in the
      // bus's graph). It is minted at startup by the push registrar / heartbeat; if
      // it is not there yet, skip this flush and try again on the next pass.
      const stored = await AsyncStorage.getItem(INSTALL_ID_KEY);
      if (!isUsableInstallId(stored)) return;
      const installId = stored.trim();
      const platform = Platform.OS;
      const appVersion = readAppVersion();
      while (queue.length > 0) {
        const batch = queue.slice(0, MAX_BATCH);
        const body = JSON.stringify(buildBatchBody(installId, platform, appVersion, batch));
        const result = await postBatch(endpoint, apiKey, body, installId);
        if (result === 'defer') retryAfter = now + CONFIG_RETRY_DELAY_MS;
        if (result !== 'remove') break;
        // Enqueues can evict the prefix during the POST. Remove by object identity
        // so new arrivals and the next unsent batch survive that eviction.
        const completed = new Set(batch);
        queue = queue.filter(event => !completed.has(event));
        await persist();
      }
    } catch {
      // Never throw.
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

/** Test seam. */
export function __resetAnalyticsBus(): void {
  queue = [];
  loading = null;
  retryAfter = 0;
  flushing = null;
}
