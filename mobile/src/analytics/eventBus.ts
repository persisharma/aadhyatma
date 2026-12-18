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
import { EventQueue } from './eventQueue';
import { buildBatchBody, sanitizeEvent, type EventFields } from './eventsPure';

const CONFIG_RETRY_DELAY_MS = 5 * 60_000;
/** Pinned default; overridable per build via EXPO_PUBLIC_EVENTS_URL. */
const DEFAULT_EVENTS_ENDPOINT = 'https://api.incardible.in/api/mobile/events';

let queue = new EventQueue();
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

/** Queue one event. Never throws. A no-op for an unknown event name. */
export async function emitEvent(
  name: string,
  fields: EventFields = {},
  now: number = Date.now()
): Promise<void> {
  try {
    const event = sanitizeEvent(name, fields, dayKeyFromDate(new Date(now)), now);
    if (!event) return;
    await queue.append(event);
  } catch {
    // Analytics must never break a caller.
  }
}

async function postBatch(
  endpoint: string,
  apiKey: string,
  body: string,
  installId: string,
  count: number
): Promise<'remove' | 'retry' | 'defer'> {
  let payloadRejected = false;
  let confirmed = false;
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
        // A maintenance page or login redirect can also return 200. Only
        // consume a partial response accounting for every submitted event.
        confirmed = res.status === 204 || res.status === 201;
        if (res.status === 200) {
          const receipt = await res.json().catch(() => null);
          confirmed = Number.isInteger(receipt?.accepted) && receipt.accepted >= 0 &&
            Array.isArray(receipt.rejected) && receipt.accepted + receipt.rejected.length === count;
        }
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
  if ((outcome === 'accepted' && confirmed) || payloadRejected) return 'remove';
  return outcome === 'retryable' ? 'retry' : 'defer';
}

/** Flush queued events in batches. Never throws. Collapses concurrent callers. */
export async function flushEvents(now: number = Date.now()): Promise<void> {
  if (flushing) return flushing;
  if (now < retryAfter) return;
  flushing = (async () => {
    try {
      let batch = await queue.peek();
      if (!batch.length) return;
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
      while (batch.length > 0) {
        const body = JSON.stringify(buildBatchBody(installId, platform, appVersion, batch));
        const result = await postBatch(endpoint, apiKey, body, installId, batch.length);
        if (result === 'defer') retryAfter = now + CONFIG_RETRY_DELAY_MS;
        if (result !== 'remove') break;
        await queue.acknowledge(batch.length);
        batch = await queue.peek();
      }
    } catch {
      // Never throw.
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

/** A real foreground transition gets a fresh attempt, even if a background
 * flush was still running or deferred when the app resumed. */
export async function resumeEventDelivery(): Promise<void> {
  if (flushing) await flushing;
  retryAfter = 0;
  await flushEvents();
}

/** Test seam. */
export function __resetAnalyticsBus(): void {
  queue = new EventQueue();
  retryAfter = 0;
  flushing = null;
}
