import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import React from 'react';
import { AppState } from 'react-native';

import {
  getVisibleInstagramItem,
  instagramExpiry,
  isInstagramTimestamp,
  INSTAGRAM_FEED_CLOCK_SKEW_MS,
  INSTAGRAM_FEED_MAX_BYTES,
  INSTAGRAM_FEED_PATH,
  INSTAGRAM_ITEM_MAX_AGE_MS,
  parseInstagramSeen,
  parseInstagramSnapshot,
  type InstagramItem,
  type InstagramSnapshot,
} from '@/social/instagramFeedContract';
import { runWhenIdle } from '@/utils/runWhenIdle';

const REFRESH_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;
const STORAGE_PREFIX = 'vedansh:home-instagram:v1';
const E2E_FIXTURE = __DEV__ && process.env.EXPO_PUBLIC_E2E_INSTAGRAM_FEED === '1';

const configuredUrl = process.env.EXPO_PUBLIC_INSTAGRAM_FEED_URL?.trim();
const FEED_URL = configuredUrl?.endsWith(INSTAGRAM_FEED_PATH) &&
  /^https:\/\/(?:[a-z\d-]+\.)+[a-z\d-]+$/i.test(configuredUrl.slice(0, -INSTAGRAM_FEED_PATH.length))
  ? configuredUrl : undefined;
export const INSTAGRAM_FEED_ENABLED = !!FEED_URL || E2E_FIXTURE;

const STORAGE_NAMESPACE = E2E_FIXTURE ? STORAGE_PREFIX + ':fixture' : STORAGE_PREFIX;
const SEEN_KEY = STORAGE_NAMESPACE + ':seen';
const SNAPSHOT_KEY = STORAGE_NAMESPACE + ':snapshot';

// Media can stay verified for two hours, but permission to display it lasts
// only until the next switch check. Never renew that permission from disk.
type CheckedSnapshot = InstagramSnapshot & { checkedAt: number };

function readCachedSnapshot(raw: string | null, now: number): CheckedSnapshot | undefined {
  if (!raw || raw.length > INSTAGRAM_FEED_MAX_BYTES + 64) return undefined;
  try {
    const { checkedAt, snapshot } = JSON.parse(raw);
    if (!isInstagramTimestamp(checkedAt) || checkedAt > now || now - checkedAt >= REFRESH_MS) return undefined;
    const parsed = parseInstagramSnapshot(JSON.stringify(snapshot));
    if (parsed && parsed.verifiedAt <= now + INSTAGRAM_FEED_CLOCK_SKEW_MS) return { ...parsed, checkedAt };
  } catch {
    // Ignore an unreadable or legacy cache entry.
  }
}

async function fetchInstagramSnapshot(signal: AbortSignal): Promise<InstagramSnapshot | null> {
  if (E2E_FIXTURE) {
    const now = Date.now();
    return {
      version: 1,
      verifiedAt: now,
      item: {
        id: '1', kind: 'reel', permalink: 'https://www.instagram.com/reel/VedanshTest/',
        publicSince: now - 60 * 60 * 1000,
        title: 'लक्ष्मण 14 साल क्यों नहीं सोए?',
      },
    };
  }
  if (!FEED_URL) throw new Error('Instagram feed is disabled');
  const response = await fetch(FEED_URL, { signal });
  if (response.status === 204) return null;
  if (!response.ok || Number(response.headers.get('content-length')) > INSTAGRAM_FEED_MAX_BYTES) {
    throw new Error('Instagram feed response failed validation');
  }
  const parsed = parseInstagramSnapshot(await response.text());
  if (!parsed || parsed.verifiedAt > Date.now() + INSTAGRAM_FEED_CLOCK_SKEW_MS) {
    throw new Error('Instagram feed snapshot failed validation');
  }
  return parsed;
}

export function useInstagramFeed() {
  const focused = useIsFocused();
  const [foreground, setForeground] = React.useState(() => !AppState.currentState || AppState.currentState === 'active');
  const [snapshot, setSnapshot] = React.useState<CheckedSnapshot>();
  const [seen, setSeen] = React.useState<ReadonlyMap<string, number>>(new Map());
  const [now, setNow] = React.useState(Date.now);
  const hydrated = React.useRef(false);
  const currentSnapshot = React.useRef<CheckedSnapshot | undefined>(undefined);
  const currentSeen = React.useRef(new Map<string, number>());
  const nextRefresh = React.useRef(0);

  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  React.useEffect(() => {
    if (!focused || !foreground) return;
    let stopped = false;
    let request: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    const refresh = async () => {
      if (stopped) return;
      if (Date.now() >= nextRefresh.current) {
        request = new AbortController();
        timeout = setTimeout(() => request?.abort(), FETCH_TIMEOUT_MS);
        try {
          const received = await fetchInstagramSnapshot(request.signal);
          if (!stopped && !request.signal.aborted) {
            if (!received) {
              currentSnapshot.current = undefined;
              void AsyncStorage.removeItem(SNAPSHOT_KEY).catch(() => {});
            } else if (!currentSnapshot.current || received.verifiedAt >= currentSnapshot.current.verifiedAt) {
              const checkedAt = Date.now();
              currentSnapshot.current = { ...received, checkedAt };
              const cache = JSON.stringify({ checkedAt, snapshot: received });
              void AsyncStorage.setItem(SNAPSHOT_KEY, cache).catch(() => {});
            }
          }
        } catch {
          // The verified snapshot can still be used until its expiry.
        } finally {
          clearTimeout(timeout);
          request = undefined;
          // Give a healthy refresh time to finish before the visible row expires.
          if (!stopped) nextRefresh.current = Date.now() + REFRESH_MS - FETCH_TIMEOUT_MS;
        }
      }
      if (stopped) return;
      // On cold start, wait for the server before using the offline fallback.
      setSnapshot(currentSnapshot.current);
      setNow(Date.now());
      refreshTimer = setTimeout(() => { void refresh(); }, Math.max(0, nextRefresh.current - Date.now()));
    };

    const idle = runWhenIdle(() => {
      void (async () => {
        if (!hydrated.current) {
          try {
            const saved = new Map(await AsyncStorage.multiGet([SEEN_KEY, SNAPSHOT_KEY]));
            if (stopped) return;
            currentSeen.current = parseInstagramSeen(saved.get(SEEN_KEY) ?? null, Date.now());
            currentSnapshot.current = readCachedSnapshot(saved.get(SNAPSHOT_KEY) ?? null, Date.now());
            hydrated.current = true;
            setSeen(currentSeen.current);
          } catch {
            // Retry hydration on the next focus rather than reviving dismissed content.
            return;
          }
        }
        if (stopped) return;
        setNow(Date.now());
        void refresh();
      })();
    });

    return () => {
      stopped = true;
      idle.cancel();
      request?.abort();
      clearTimeout(timeout);
      clearTimeout(refreshTimer);
    };
  }, [focused, foreground]);

  React.useEffect(() => {
    if (!snapshot?.item || !focused || !foreground) return;
    const expiry = Math.min(instagramExpiry(snapshot), snapshot.checkedAt + REFRESH_MS);
    const wait = Math.max(0, expiry - Date.now());
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [snapshot, focused, foreground]);

  const markSeen = React.useCallback((item: InstagramItem) => {
    const at = Date.now();
    const remaining = new Map([...currentSeen.current].filter(([, until]) => until > at));
    remaining.set(item.id, at + INSTAGRAM_ITEM_MAX_AGE_MS);
    currentSeen.current = remaining;
    setSeen(remaining);
    setNow(at);
    void AsyncStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(remaining))).catch(() => {});
  }, []);

  const displayTime = Math.max(now, Date.now());
  const allowed = snapshot && displayTime >= snapshot.checkedAt && displayTime - snapshot.checkedAt < REFRESH_MS;
  return { item: allowed ? getVisibleInstagramItem(snapshot, seen, displayTime) : undefined, markSeen, active: focused && foreground };
}
