import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { canonicalSourceId } from '@/data/sourceIdMigration';
import { toDateKey, useUserActivity } from '@/contexts/UserActivityContext';
import { setItemWithRetry } from '@/utils/persistWithRetry';

const STORAGE_KEY = '@vedansh/reading-progress';

export type ReadingProgress = {
  sourceId: string;
  chapter?: number;
  verseIndex: number;
  updatedAt: number;
};

type ProgressMap = Record<string, ReadingProgress>;

type LoadState = 'loading' | 'ready' | 'unavailable' | 'retrying';

type ReadingProgressContextValue = {
  loadState: LoadState;
  retryRead: () => void;
  progress: ProgressMap;
  isLoading: boolean;
  /** Latest position across all subsections of a source (drives the book-level resume sheet). */
  getProgress: (sourceId: string) => ReadingProgress | undefined;
  /** Saved position within a specific subsection/chapter (drives subsection auto-jump). */
  getChapterProgress: (sourceId: string, chapter?: number) => ReadingProgress | undefined;
  /**
   * Save a position. `log: false` skips the read-activity log — used by the
   * illustrated stories (`data/storyProgress.ts`), whose namespaced ids are not
   * library texts and must not appear in the profile's per-text reading totals.
   */
  setProgress: (entry: ReadingProgress, options?: { log?: boolean }) => void;
  /** Clear every subsection's saved position for a source. */
  clearProgress: (sourceId: string) => void;
  /** Clear the saved position for a single subsection/chapter, leaving siblings intact. */
  clearChapterProgress: (sourceId: string, chapter?: number) => void;
};

const ReadingProgressContext = createContext<ReadingProgressContextValue>({
  loadState: 'loading',
  retryRead: () => {},
  progress: {},
  isLoading: true,
  getProgress: () => undefined,
  getChapterProgress: () => undefined,
  setProgress: () => {},
  clearProgress: () => {},
  clearChapterProgress: () => {},
});

/**
 * Storage key for a progress entry. Chaptered sources are tracked per
 * subsection (`<sourceId>::<chapter>`) so each chapter keeps its own resume
 * position; sources without chapters keep a single entry under `<sourceId>`.
 */
function progressKey(sourceId: string, chapter?: number): string {
  return typeof chapter === 'number' ? `${sourceId}::${chapter}` : sourceId;
}

function migrate(map: unknown): { items: ProgressMap; changed: boolean } {
  if (!map || typeof map !== 'object' || Array.isArray(map)) throw new Error('Invalid progress map');
  let changed = false;
  const items: ProgressMap = Object.create(null);
  for (const [key, value] of Object.entries(map as Record<string, unknown>)) {
    const entry = value as ReadingProgress;
    if (!entry || typeof entry.sourceId !== 'string' || !entry.sourceId.trim() ||
        !Number.isSafeInteger(entry.verseIndex) || entry.verseIndex < 0 ||
        !Number.isFinite(entry.updatedAt) || !Number.isFinite(new Date(entry.updatedAt).getTime()) ||
        (entry.chapter !== undefined && (!Number.isSafeInteger(entry.chapter) || entry.chapter < 0))) {
      throw new Error('Invalid progress entry');
    }
    const sid = canonicalSourceId(entry.sourceId);
    const [keySource, keyChapter, extra] = key.split('::');
    if (canonicalSourceId(keySource) !== sid || extra !== undefined ||
        (keyChapter !== undefined && (entry.chapter === undefined || keyChapter !== String(entry.chapter)))) {
      throw new Error('Progress key does not match entry');
    }
    const canonicalEntry = sid === entry.sourceId ? entry : { ...entry, sourceId: sid };
    // Re-key to the per-subsection composite key. Legacy stores keyed entries
    // by bare sourceId (one position per book); migrate them to `<sourceId>::<chapter>`.
    const newKey = progressKey(sid, canonicalEntry.chapter);
    if (newKey !== key || canonicalEntry !== entry) {
      changed = true;
    }
    // If two entries collapse to the same key (e.g. legacy + canonical sourceId,
    // or a duplicate), keep the more recent one.
    const existing = items[newKey];
    if (!existing || existing.updatedAt < canonicalEntry.updatedAt) {
      items[newKey] = canonicalEntry;
    }
  }
  return { items, changed };
}

export function ReadingProgressProvider({ children }: { children: React.ReactNode }) {
  const [progress, setProgressState] = useState<ProgressMap>({});
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const manualRead = useRef<(() => void) | null>(null);
  const retryRead = useCallback(() => manualRead.current?.(), []);
  const { logRead } = useUserActivity();
  // Ref mirrors keep the mutators identity-stable (same pattern as
  // UserActivityContext's activityRef). Every reader screen puts setProgress
  // in its persist-effect deps, so a setProgress that depended on `progress`
  // would change identity on every write and re-run every mounted reader's
  // effect — including readers sitting unfocused in other stacks/tabs.
  const progressRef = useRef<ProgressMap>({});
  const loadingRef = useRef(true);

  const logReadRef = useRef(logRead);
  useEffect(() => { logReadRef.current = logRead; }, [logRead]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const delays = [1000, 3000];
    async function hydrate(attempt: number | 'manual') {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!active) return;
        const { items, changed } = migrate(raw === null ? {} : JSON.parse(raw));
        // A manual recheck is read-only, even when legacy keys need migrating.
        if (changed && attempt !== 'manual') {
          void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items)).catch(() => undefined);
        }
        progressRef.current = items;
        loadingRef.current = false;
        setProgressState(items);
        setLoadState('ready');
      } catch {
        // Keep the original bytes and every mutation gated until a whole map is readable.
        if (!active) return;
        if (attempt !== 'manual' && attempt < delays.length) {
          timer = setTimeout(() => void hydrate(attempt + 1), delays[attempt]);
        } else {
          setLoadState('unavailable');
          manualRead.current = () => {
            // Consume the action synchronously so rapid taps issue only one read.
            manualRead.current = null;
            setLoadState('retrying');
            void hydrate('manual');
          };
        }
      }
    }
    void hydrate(0);
    return () => {
      active = false;
      manualRead.current = null;
      loadingRef.current = true;
      clearTimeout(timer);
    };
  }, []);

  const persist = useCallback((next: ProgressMap) => {
    progressRef.current = next;
    setProgressState(next);
    void setItemWithRetry(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const setProgress = useCallback(
    (entry: ReadingProgress, options?: { log?: boolean }) => {
      if (loadingRef.current) return;
      const current = progressRef.current;
      const key = progressKey(entry.sourceId, entry.chapter);
      const existing = current[key];
      if (existing && existing.verseIndex === entry.verseIndex) {
        if (toDateKey(new Date(existing.updatedAt)) === toDateKey(new Date(entry.updatedAt))) {
          // Same page, same day → hard no-op. Do NOT refresh `updatedAt`:
          // routine/sadhana completion and its doneAt timestamp are derived
          // LIVE from getProgress()'s max-updatedAt entry (routine/units.ts,
          // useSadhanaToday), so bumping a sibling chapter's entry on a mere
          // re-open flips which entry is "latest" and un-completes items
          // finished earlier today. (A recency-bump variant shipped briefly
          // for the retired Home continue-reading card — design.md §49.)
          return;
        }
      }
      persist({ ...current, [key]: entry });
      if (options?.log !== false) logReadRef.current(entry.sourceId);
    },
    [persist]
  );

  const clearProgress = useCallback(
    (sourceId: string) => {
      const current = progressRef.current;
      if (loadingRef.current) return;
      const sid = canonicalSourceId(sourceId);
      const keys = Object.keys(current).filter((k) => current[k].sourceId === sid);
      if (keys.length === 0) return;
      const next = { ...current };
      for (const k of keys) delete next[k];
      persist(next);
    },
    [persist]
  );

  const clearChapterProgress = useCallback(
    (sourceId: string, chapter?: number) => {
      const current = progressRef.current;
      if (loadingRef.current) return;
      const key = progressKey(canonicalSourceId(sourceId), chapter);
      if (!(key in current)) return;
      const next = { ...current };
      delete next[key];
      persist(next);
    },
    [persist]
  );

  const getProgress = useCallback(
    (sourceId: string) => {
      const sid = canonicalSourceId(sourceId);
      let latest: ReadingProgress | undefined;
      for (const entry of Object.values(progress)) {
        if (entry.sourceId !== sid) continue;
        if (!latest || entry.updatedAt > latest.updatedAt) latest = entry;
      }
      return latest;
    },
    [progress]
  );

  const getChapterProgress = useCallback(
    (sourceId: string, chapter?: number) =>
      progress[progressKey(canonicalSourceId(sourceId), chapter)],
    [progress]
  );

  return (
    <ReadingProgressContext.Provider
      value={{ progress, loadState, retryRead, isLoading: loadState !== 'ready', getProgress, getChapterProgress, setProgress, clearProgress, clearChapterProgress }}
    >
      {children}
    </ReadingProgressContext.Provider>
  );
}

const CitationVisitContext = createContext(false);
const skipCitationProgress = () => {};

export function CitationVisit({ children }: React.PropsWithChildren) {
  const progress = useContext(ReadingProgressContext);
  const value = React.useMemo(() => ({ ...progress, setProgress: skipCitationProgress }), [progress]);
  return <CitationVisitContext.Provider value={true}>
    <ReadingProgressContext.Provider value={value}>{children}</ReadingProgressContext.Provider>
  </CitationVisitContext.Provider>;
}

export function useIsCitationVisit() {
  return useContext(CitationVisitContext);
}

export function useReadingProgress(readerStartIndex?: number, openedBeforeHydration = false) {
  const context = useContext(ReadingProgressContext);
  const { setProgress, isLoading } = context;
  // A visit that opened before hydration owns its displayed page. Recovery
  // must neither reposition the pager nor replay its automatic save effect.
  const blockedPage = useRef(isLoading || openedBeforeHydration ? readerStartIndex : undefined);
  const loading = useRef(isLoading);
  React.useLayoutEffect(() => { loading.current = isLoading; }, [isLoading]);
  const saveReaderPage = useCallback((entry: ReadingProgress) => {
    if (loading.current) {
      blockedPage.current = entry.verseIndex;
      return;
    }
    if (blockedPage.current === entry.verseIndex) return;
    blockedPage.current = undefined;
    setProgress(entry);
  }, [setProgress]);
  return readerStartIndex === undefined ? context : { ...context, setProgress: saveReaderPage };
}
