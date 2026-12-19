import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import React from 'react';
import { AppState } from 'react-native';

import {
  getVisibleInstagramItem, GALLERY_MAX_BYTES, parseGalleryPage, parseCachedGallery, type GalleryPage,
  GALLERY_CACHE_MAX_AGE_MS, INSTAGRAM_FEED_MAX_AGE_MS,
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

export type DisplayPage = GalleryPage & { latestOnly?: boolean };
type Feed = DisplayPage | InstagramSnapshot;
const CACHE_KEY = STORAGE_NAMESPACE + ':first-page:' + (E2E_FIXTURE ? 'fixture' : FEED_URL);

export function displayDeadline(feed: Feed) {
  if (feed.version === 1) return instagramExpiry(feed);
  const limit = feed.verifiedAt + GALLERY_CACHE_MAX_AGE_MS;
  return feed.latestOnly && feed.items[0]
    ? Math.min(limit, feed.items[0].publicSince + INSTAGRAM_ITEM_MAX_AGE_MS)
    : limit;
}

// Home and the gallery share one sanitized first page. Serialize mutations so
// a slow save cannot undo a newer clear when switching screens.
let writes = Promise.resolve();
function saveFeed(feed: Feed | null) {
  if (!INSTAGRAM_FEED_ENABLED) return;
  writes = writes.then(async () => {
    if (!feed) return AsyncStorage.removeItem(CACHE_KEY);
    const kind = feed.version === 1 ? 'v' : feed.latestOnly ? 'l' : 'g';
    await AsyncStorage.setItem(CACHE_KEY, kind + JSON.stringify(feed));
  }).catch(() => {});
}

export async function readCachedFeed(): Promise<Feed | undefined> {
  if (!INSTAGRAM_FEED_ENABLED) return;
  try {
    await writes;
    const saved = await AsyncStorage.getItem(CACHE_KEY);
    if (!saved || saved.length > GALLERY_MAX_BYTES + 1) return;
    const now = Date.now();
    const raw = saved.slice(1);
    if (saved[0] === 'v') {
      const snapshot = parseInstagramSnapshot(raw);
      return getVisibleInstagramItem(snapshot, new Map(), now) ? snapshot : undefined;
    }
    if (saved[0] !== 'g' && saved[0] !== 'l') return;
    const parsed = parseCachedGallery(raw, now);
    if (!parsed?.items.length) return;
    const page = { ...parsed, latestOnly: saved[0] === 'l' };
    if (now < displayDeadline(page)) return page;
  } catch {
    // Storage failure must not block a fresh network request.
  }
}

// The first Worker deployment matches the bare URL but returns the website's 404
// for query strings. Only bridge that case. Never retry a hidden or failed feed.
async function readPage(page: number, signal: AbortSignal): Promise<DisplayPage | InstagramSnapshot | null> {
  if (!FEED_URL) throw new Error('Gallery disabled');
  // Match the Worker's route bound even if a broken feed always reports more.
  if (page > 16) throw new Error('Gallery page out of range');
  let response = await fetch(FEED_URL + '?gallery=' + page, { signal });
  const bare = page === 0 && response.status === 404;
  if (bare && !signal.aborted) response = await fetch(FEED_URL, { signal });
  if (response.status === 204 || response.status === 401 || response.status === 403) return null;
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
  if (now - snapshot.verifiedAt >= INSTAGRAM_FEED_MAX_AGE_MS) throw new Error('Stale snapshot');
  if (!snapshot.item || !bare) return snapshot;
  const item = getVisibleInstagramItem(snapshot, new Map(), now);
  if (!item) throw new Error('Ineligible latest item');
  // A verified latest-only response still opens inside the gallery.
  return { version: 2, page: 0, verifiedAt: snapshot.verifiedAt, items: [item],
    more: false, truncated: true, latestOnly: true };
}

async function firstPage(signal: AbortSignal, minimum: number, previous?: Feed): Promise<Feed | null> {
  if (E2E_FIXTURE) {
    // The second development launch exercises the actual disk-first path.
    if (previous && process.env.EXPO_PUBLIC_E2E_INSTAGRAM_OFFLINE === '1') throw new Error('Offline fixture');
    const now = Date.now();
    const items: InstagramItem[] = [
      { id: '1', kind: 'reel', permalink: 'https://www.instagram.com/reel/VedanshTest/',
        publicSince: now - 60 * 60 * 1000, title: 'लक्ष्मण 14 साल क्यों नहीं सोए?' },
      { id: '2', kind: 'post', permalink: 'https://www.instagram.com/p/VedanshPostTest/',
        publicSince: now - 3 * 86400000, title: 'राम दरबार' },
      { id: '3', kind: 'reel', permalink: 'https://www.instagram.com/reel/VedanshOlderTest/',
        publicSince: now - 7 * 86400000, title: 'गजेन्द्र मोक्ष' },
    ];
    const fixture: DisplayPage = { version: 2, page: 0, verifiedAt: now, items, more: false, truncated: false };
    saveFeed(fixture);
    return fixture;
  }
  const result = await readPage(0, signal);
  if (signal.aborted || (result && result.verifiedAt < minimum)) throw new Error('Obsolete response');
  if (result?.version === 2 && !result.items.length) throw new Error('No gallery updates');
  if (result?.version === 2 && result.latestOnly && previous?.version === 2 && !previous.latestOnly &&
      previous.items[0]?.id === result.items[0].id && Date.now() < displayDeadline(previous)) {
    // A missing query route must not shrink a previously loaded gallery to one tile.
    // Do not renew the archive's verification time with the latest-only response.
    return previous;
  }
  const next = result?.version === 1 && !result.item ? null : result;
  saveFeed(next);
  return next;
}

export async function loadGalleryPage(page: number, signal: AbortSignal, minimum: number, previous?: DisplayPage): Promise<DisplayPage | null> {
  const result = page === 0 ? await firstPage(signal, minimum, previous) : await readPage(page, signal);
  if (result?.version === 2) return result;
  if (page === 0 && !result) return null;
  throw new Error('Gallery unavailable');
}

export function useInstagramFeed() {
  const focused = useIsFocused();
  const [foreground, setForeground] = React.useState(() => !AppState.currentState || AppState.currentState === 'active');
  const [snapshot, setSnapshot] = React.useState<Feed>();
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
    let previous: Feed | undefined;
    let stopped = false;
    let request: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let idleDeadline: ReturnType<typeof setTimeout> | undefined;
    let retried = false;

    const refresh = async () => {
      if (stopped) return;
      let delay = REFRESH_MS - FETCH_TIMEOUT_MS;
      const controller = new AbortController();
      request = controller;
      timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const received = await firstPage(controller.signal, latestVerification.current, previous);
        if (stopped || controller.signal.aborted) return;
        if (received) latestVerification.current = received.verifiedAt;
        retried = false;
        previous = received ?? undefined;
        setSnapshot(previous);
      } catch {
        // A cold start can race connectivity. Retry once without waiting five
        // minutes, but never turn an explicit disable response into a retry.
        if (!previous && !retried) {
          retried = true;
          delay = 30_000;
        }
      } finally {
        clearTimeout(timeout);
        request = undefined;
      }
      if (stopped) return;
      setNow(Date.now());
      refreshTimer = setTimeout(() => { void refresh(); }, delay);
    };

    let idle: ReturnType<typeof runWhenIdle> | undefined;
    void (async () => {
      const [cached, saved] = await Promise.all([
        readCachedFeed(),
        hydrated.current ? null : AsyncStorage.getItem(SEEN_KEY).catch(() => undefined),
      ]);
      if (stopped) return;
      if (!hydrated.current && saved !== undefined) {
        currentSeen.current = parseInstagramSeen(saved, Date.now());
        hydrated.current = true;
        setSeen(currentSeen.current);
      }
      if (cached && cached.verifiedAt >= latestVerification.current) {
        latestVerification.current = cached.verifiedAt;
        previous = cached;
        setSnapshot(cached);
      }
      setNow(Date.now());
      // Continuous interactions may starve the idle callback. Whichever runs
      // first owns the initial fetch, including when the callback runs inline.
      let started = false;
      const start = () => {
        if (started || stopped) return;
        started = true;
        clearTimeout(idleDeadline);
        void refresh();
      };
      idleDeadline = setTimeout(start, 2000);
      idle = runWhenIdle(start);
    })();

    return () => {
      stopped = true;
      clearTimeout(idleDeadline);
      idle?.cancel();
      request?.abort();
      clearTimeout(timeout);
      clearTimeout(refreshTimer);
    };
  }, [focused, foreground]);

  React.useEffect(() => {
    if (!snapshot || !focused || !foreground) return;
    const expiry = displayDeadline(snapshot);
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
  const gallery = snapshot?.version === 2;
  const item = !snapshot || displayTime >= displayDeadline(snapshot) ? undefined
    : snapshot.version === 2 ? snapshot.items[0]
    : hydrated.current ? getVisibleInstagramItem(snapshot, seen, displayTime) : undefined;
  return { item, gallery, isNew: !!item && displayTime - item.publicSince < INSTAGRAM_ITEM_MAX_AGE_MS &&
    !seen.has(item.id), markSeen, active: focused && foreground };
}
