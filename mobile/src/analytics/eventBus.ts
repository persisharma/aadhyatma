/**
 * Analytics event bus: an offline-first queue that batches events to the
 * self-hosted `/api/mobile/events` endpoint.
 *
 * Contract (same discipline as the heartbeat / push registrar):
 * - **Never throws, never blocks, never prompts.** Every path is wrapped; the
 *   only cost on a hot path is an AsyncStorage write.
 * - **Capture-only until configured.** With no endpoint+key the queue persists
 *   on device and nothing leaves it.
 * - **2xx-only.** A batch is cleared only when the server accepts it (or gives a
 *   definitive 4xx — a malformed batch would be rejected identically forever).
 *   Offline / 5xx keeps the queue for the next flush.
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
  type EventFields,
  type QueuedEvent,
} from './eventsPure';

const QUEUE_KEY = '@vedansh/analytics-queue';
/** Pinned default; overridable per build via EXPO_PUBLIC_EVENTS_URL. */
const DEFAULT_EVENTS_ENDPOINT = 'https://api.incardible.in/api/mobile/events';

let queue: QueuedEvent[] = [];
let loaded = false;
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

async function loadQueue(): Promise<void> {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    queue = Array.isArray(parsed) ? parsed : [];
  } catch {
    queue = [];
  }
  loaded = true;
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
): Promise<boolean> {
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
  // 'accepted' → clear the batch; 'rejected' → drop it (a malformed batch would
  // be rejected identically). 'retryable' → keep for the next flush.
  return outcome === 'accepted' || outcome === 'rejected';
}

/** Flush queued events in batches. Never throws. Collapses concurrent callers. */
export async function flushEvents(now: number = Date.now()): Promise<void> {
  if (flushing) return flushing;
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
        const done = await postBatch(endpoint, apiKey, body, installId);
        if (!done) break; // offline / 5xx — keep the queue, try later
        queue = queue.slice(batch.length);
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
  loaded = false;
  flushing = null;
}
