import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import React from 'react';
import { AppState } from 'react-native';

import {
  getVisibleInstagramItem,
  instagramExpiry,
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

// Only a successful check in this Home session can authorize display.
// Older versions saved snapshots on disk. Never hydrate those, even offline.
type CheckedSnapshot = InstagramSnapshot & { checkedAt: number };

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
  if (response.status !== 200 || Number(response.headers.get('content-length')) > INSTAGRAM_FEED_MAX_BYTES) {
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
  const latestVerification = React.useRef(0);
  const currentSeen = React.useRef(new Map<string, number>());

  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  React.useEffect(() => {
    if (!focused || !foreground) {
      setSnapshot(undefined);
      return;
    }
    let stopped = false;
    let request: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    const refresh = async () => {
      if (stopped) return;
      const controller = new AbortController();
      request = controller;
      timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      let checked: CheckedSnapshot | undefined;
      try {
        const received = await fetchInstagramSnapshot(controller.signal);
        if (stopped) return;
        if (!controller.signal.aborted && received && received.verifiedAt >= latestVerification.current) {
          latestVerification.current = received.verifiedAt;
          checked = { ...received, checkedAt: Date.now() };
        }
      } catch {
        // This optional card disappears silently on any failed check.
      } finally {
        clearTimeout(timeout);
        request = undefined;
      }
      if (stopped) return;
      setSnapshot(checked);
      setNow(Date.now());
      // Start early so a healthy refresh can finish before the row expires.
      refreshTimer = setTimeout(() => { void refresh(); }, REFRESH_MS - FETCH_TIMEOUT_MS);
    };

    const idle = runWhenIdle(() => {
      void (async () => {
        if (!hydrated.current) {
          try {
            const saved = await AsyncStorage.getItem(SEEN_KEY);
            if (stopped) return;
            currentSeen.current = parseInstagramSeen(saved, Date.now());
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
