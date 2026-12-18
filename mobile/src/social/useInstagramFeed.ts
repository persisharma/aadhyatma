import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import React from 'react';
import { AppState } from 'react-native';

import {
  getVisibleInstagramItem, GALLERY_MAX_BYTES, parseGalleryPage, type GalleryPage, INSTAGRAM_FEED_MAX_AGE_MS,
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
type Feed = InstagramSnapshot & { gallery?: boolean; legacyExpiry?: number };
export type DisplayPage = GalleryPage & { legacyExpiry?: number };
type CheckedSnapshot = Feed & { checkedAt: number };

// The first Worker deployment matches the bare URL but returns the website's 404
// for query strings. Only bridge that case. Never retry a hidden or failed feed.
async function readPage(page: number, signal: AbortSignal): Promise<DisplayPage | InstagramSnapshot | null> {
  if (!FEED_URL) throw new Error('Gallery disabled');
  let response = await fetch(FEED_URL + '?gallery=' + page, { signal });
  const bare = page === 0 && response.status === 404;
  if (bare && !signal.aborted) response = await fetch(FEED_URL, { signal });
  if (response.status === 204) return null;
  const limit = bare ? INSTAGRAM_FEED_MAX_BYTES : GALLERY_MAX_BYTES;
  if (response.status !== 200 || Number(response.headers.get('content-length')) > limit) {
    throw new Error('Gallery unavailable');
  }
  const raw = await response.text();
  const now = Date.now();
  const result = !bare && parseGalleryPage(raw, page, now);
  if (result) return result;
  const snapshot = page === 0 && parseInstagramSnapshot(raw);
  if (!snapshot || snapshot.verifiedAt > now + INSTAGRAM_FEED_CLOCK_SKEW_MS) throw new Error('Invalid gallery');
  if (!bare) return snapshot;
  const item = getVisibleInstagramItem(snapshot, new Map(), now);
  if (!item) return null;
  // Keep the old freshness deadline and offer the full profile below the tile.
  return { version: 2, page: 0, verifiedAt: snapshot.verifiedAt, items: [item],
    more: false, truncated: true, legacyExpiry: instagramExpiry(snapshot) };
}

export async function loadGalleryPage(page: number, signal: AbortSignal): Promise<DisplayPage> {
  if (E2E_FIXTURE) {
    const fixture = await fetchInstagramSnapshot(signal);
    const now = Date.now();
    const items: InstagramItem[] = fixture?.item ? [
      fixture.item,
      { id: '2', kind: 'post', permalink: 'https://www.instagram.com/p/VedanshPostTest/',
        publicSince: now - 3 * 86400000, title: 'राम दरबार' },
      { id: '3', kind: 'reel', permalink: 'https://www.instagram.com/reel/VedanshOlderTest/',
        publicSince: now - 7 * 86400000, title: 'गजेन्द्र मोक्ष' },
    ] : [];
    return { version: 2, page, verifiedAt: now, items, more: false, truncated: false };
  }
  const result = await readPage(page, signal);
  if (result?.version !== 2) throw new Error('Gallery unavailable');
  return result;
}

async function fetchInstagramSnapshot(signal: AbortSignal): Promise<Feed | null> {
  if (E2E_FIXTURE) {
    const now = Date.now();
    return {
      version: 1, gallery: true,
      verifiedAt: now,
      item: {
        id: '1', kind: 'reel', permalink: 'https://www.instagram.com/reel/VedanshTest/',
        publicSince: now - 60 * 60 * 1000,
        title: 'लक्ष्मण 14 साल क्यों नहीं सोए?',
      },
    };
  }
  const page = await readPage(0, signal);
  if (page?.version !== 2) return page;
  return { version: 1, verifiedAt: page.verifiedAt, item: page.items[0] ?? null,
    gallery: true, legacyExpiry: page.legacyExpiry };
}

function expiresAt(snapshot: Feed) {
  if (!snapshot.gallery) return instagramExpiry(snapshot);
  return snapshot.legacyExpiry ?? snapshot.verifiedAt + INSTAGRAM_FEED_MAX_AGE_MS;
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
    const expiry = Math.min(expiresAt(snapshot), snapshot.checkedAt + REFRESH_MS);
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
  const gallery = !!snapshot?.gallery;
  const item = !allowed || !snapshot ? undefined : gallery
    ? (displayTime < expiresAt(snapshot) ? snapshot.item ?? undefined : undefined)
    : getVisibleInstagramItem(snapshot, seen, displayTime);
  return { item, gallery, isNew: !!item && displayTime - item.publicSince < INSTAGRAM_ITEM_MAX_AGE_MS &&
    !seen.has(item.id), markSeen, active: focused && foreground };
}
