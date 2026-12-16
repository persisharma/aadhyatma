import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { canonicalBookmarkId, canonicalSourceId, migrateManasPosition } from '@/data/sourceIdMigration';
import { reportRatingAsk } from '@/contexts/ratingAsk';
import { setItemWithRetry, showBookmarksLoadingNotice, showNotice, bookmarksReadError, bookmarksRetryHint } from '@/utils/persistWithRetry';
import type { TabParamList } from '@/navigation/types';

const STORAGE_KEY = '@vedansh/bookmarks';

export type BookmarkRef = {
  id: string;
  sourceId: string;
  chapter?: number;
  verseIndex: number;
  savedAt: number;
  previewHi: string;
  previewEn: string;
};

export type BookmarkSaveOrigin = { routeKey: string; tab: keyof TabParamList };
type BookmarkSaveNotice = BookmarkSaveOrigin & { bookmarkId: string };

type BookmarksContextValue = {
  bookmarks: BookmarkRef[];
  isLoading: boolean;
  readFailed: boolean;
  retry: () => void;
  addBookmark: (ref: BookmarkRef) => void;
  removeBookmark: (id: string) => void;
  isBookmarked: (id: string) => boolean;
  saveNotice: BookmarkSaveNotice | null;
  dismissSaveNotice: () => void;
};

const BookmarksContext = createContext<BookmarksContextValue>({
  bookmarks: [],
  isLoading: true,
  readFailed: false,
  retry: () => {},
  addBookmark: () => {},
  removeBookmark: () => {},
  isBookmarked: () => false,
  saveNotice: null,
  dismissSaveNotice: () => {},
});

function migrate(list: unknown): { items: BookmarkRef[]; changed: boolean } {
  if (!Array.isArray(list)) throw new Error('Expected a bookmark array');
  let changed = false;
  const seenIds = new Set<string>();
  const items: BookmarkRef[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object' ||
        typeof raw.id !== 'string' || !raw.id.trim() ||
        typeof raw.sourceId !== 'string' || !raw.sourceId.trim() ||
        !Number.isSafeInteger(raw.verseIndex) || raw.verseIndex < 0 ||
        (raw.chapter !== undefined && !Number.isSafeInteger(raw.chapter)) ||
        !Number.isFinite(raw.savedAt) ||
        typeof raw.previewHi !== 'string' || typeof raw.previewEn !== 'string') {
      throw new Error('Unsupported saved verse');
    }
    const item = migrateManasPosition<BookmarkRef>(raw);
    const newSourceId = canonicalSourceId(item.sourceId);
    const newId = item === raw ? canonicalBookmarkId(item.id, newSourceId)
      : `${newSourceId}:${item.chapter}:${item.verseIndex}`;
    const rewritten = item !== raw || newSourceId !== item.sourceId || newId !== item.id;
    if (rewritten) changed = true;
    // De-dup: if migration produces an id that already exists (because the
    // user re-bookmarked the same verse under the canonical id after install),
    // keep the most recent one and drop the older.
    if (seenIds.has(newId)) {
      changed = true;
      const existingIdx = items.findIndex((b) => b.id === newId);
      if (existingIdx >= 0 && items[existingIdx].savedAt < item.savedAt) {
        items[existingIdx] = { ...item, sourceId: newSourceId, id: newId };
      }
      continue;
    }
    seenIds.add(newId);
    items.push(rewritten ? { ...item, sourceId: newSourceId, id: newId } : item);
  }
  return { items, changed };
}

export function BookmarksProvider({ children, getSaveOrigin }: {
  children: React.ReactNode;
  getSaveOrigin?: () => BookmarkSaveOrigin | undefined;
}) {
  const [bookmarks, setBookmarks] = useState<BookmarkRef[]>([]);
  const [saveNotice, setSaveNotice] = useState<BookmarkSaveNotice | null>(null);
  const visibleSaveNotice = useRef<BookmarkSaveNotice | null>(null);
  const latestSave = useRef(0);
  type Status = 'loading' | 'ready' | 'unreadable';
  const [status, setStatus] = useState<Status>('loading');
  const phase = useRef<Status>('loading');
  const latest = useRef(bookmarks);
  const generation = useRef(0);

  const hydrate = useCallback(async () => {
    const ticket = ++generation.current;
    phase.current = 'loading';
    setStatus('loading');
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (generation.current !== ticket) return;
      const { items, changed } = migrate(raw === null ? [] : JSON.parse(raw));
      if (changed) await setItemWithRetry(STORAGE_KEY, JSON.stringify(items));
      if (generation.current !== ticket) return;
      latest.current = items;
      setBookmarks(items);
      phase.current = 'ready';
      setStatus('ready');
    } catch {
      if (generation.current !== ticket) return;
      phase.current = 'unreadable';
      setStatus('unreadable');
    }
  }, []);

  useEffect(() => {
    void hydrate();
    return () => {
      ++generation.current;
      phase.current = 'loading';
    };
  }, [hydrate]);

  const retry = useCallback(() => {
    if (phase.current === 'unreadable') void hydrate();
  }, [hydrate]);

  const canChange = () => {
    if (phase.current === 'ready') return true;
    if (phase.current === 'loading') showBookmarksLoadingNotice();
    else void showNotice(bookmarksReadError, bookmarksRetryHint);
    return false;
  };

  const persist = useCallback((next: BookmarkRef[]) => {
    latest.current = next;
    setBookmarks(next);
    return setItemWithRetry(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const dismissSaveNotice = useCallback(() => {
    if (!visibleSaveNotice.current) return;
    visibleSaveNotice.current = null;
    setSaveNotice(null);
    // The explicit save action gets its window before a rating ask can appear.
    reportRatingAsk('bookmark-saved');
  }, []);

  const addBookmark = useCallback((ref: BookmarkRef) => {
    if (!canChange()) return;
    const previous = latest.current;
    const saved = persist([ref, ...previous.filter((b) => b.id !== ref.id)]);
    if (previous.some((b) => b.id === ref.id)) return;
    const origin = getSaveOrigin?.();
    if (!origin) {
      reportRatingAsk('bookmark-saved');
      return;
    }
    const ticket = ++latestSave.current;
    const storageGeneration = generation.current;
    void saved.then((success) => {
      if (!success || ticket !== latestSave.current || generation.current !== storageGeneration ||
          !latest.current.some((bookmark) => bookmark.id === ref.id)) return;
      if (getSaveOrigin?.()?.routeKey !== origin.routeKey) {
        reportRatingAsk('bookmark-saved');
        return;
      }
      const notice = { ...origin, bookmarkId: ref.id };
      visibleSaveNotice.current = notice;
      setSaveNotice(notice);
    });
  }, [getSaveOrigin, persist]);

  const removeBookmark = useCallback((id: string) => {
    if (!canChange()) return;
    void persist(latest.current.filter((b) => b.id !== id));
    if (visibleSaveNotice.current?.bookmarkId === id) dismissSaveNotice();
  }, [dismissSaveNotice, persist]);

  const isBookmarked = useCallback(
    (id: string) => bookmarks.some((b) => b.id === id),
    [bookmarks]
  );

  return (
    <BookmarksContext.Provider value={{ bookmarks, isLoading: status === 'loading', readFailed: status === 'unreadable', retry, addBookmark, removeBookmark, isBookmarked, saveNotice, dismissSaveNotice }}>
      {children}
    </BookmarksContext.Provider>
  );
}

export function useBookmarks() {
  return useContext(BookmarksContext);
}
