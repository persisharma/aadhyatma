import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { LibraryEntry } from '@/data/texts';
import { buildEntryStartTarget, navigateToEntryStart } from '@/navigation/entryRoutes';

type Navigation = Parameters<typeof navigateToEntryStart>[0] & {
  isFocused?: () => boolean;
  addListener?: (event: 'blur', callback: () => void) => () => void;
};

type DoorOptions = {
  allowListingsWhileLoading?: boolean;
  markSeenOnStart?: (sourceId: string) => void;
};

/**
 * `useLibraryEntryNavigation` for surfaces on Home's launch graph (featured
 * tiles, the आज के लिए row). Opening a text that has a saved place offers the
 * resume sheet instead of pushing the reader at page 1 — whose mount effect
 * would overwrite the saved place (design.md §40).
 *
 * The sheet and its read-coverage store load only when a sheet is actually
 * due, so nothing here adds to the startup import graph or hydrates coverage
 * on the first frame (`data/__tests__/launchGraph.test.ts`).
 */
export function useEntryDoor(
  navigation: Navigation,
  { allowListingsWhileLoading, markSeenOnStart }: DoorOptions = {},
) {
  const { getProgress, isLoading, loadState } = useReadingProgress();
  const [pendingEntry, setPendingEntry] = useState<LibraryEntry | null>(null);

  const [waiting, setWaiting] = useState<LibraryEntry | null>(null);
  const readPending = loadState === 'loading' || loadState === 'retrying';

  const openEntry = useCallback((entry: LibraryEntry) => {
    // A chapter list can open safely during recovery. Its chapter door already
    // guards the page that was opened before hydration (#778).
    if (readPending && (!allowListingsWhileLoading || buildEntryStartTarget(entry)?.screen.endsWith('Reader'))) {
      setWaiting(entry);
      return;
    }
    setWaiting(null);
    const progress = isLoading ? undefined : getProgress(entry.id);
    if (progress && progress.verseIndex > 0) {
      setPendingEntry(entry);
      return;
    }
    markSeenOnStart?.(entry.id);
    navigateToEntryStart(navigation, entry);
  }, [allowListingsWhileLoading, getProgress, isLoading, markSeenOnStart, navigation, readPending]);

  useEffect(() => {
    if (waiting) return navigation.addListener?.('blur', () => setWaiting(null));
  }, [navigation, waiting]);

  useEffect(() => {
    if (!waiting || readPending) return;
    setWaiting(null);
    if (navigation.isFocused?.() !== false) openEntry(waiting);
  }, [navigation, openEntry, readPending, waiting]);

  let resumeSheet: ReactNode = null;
  if (pendingEntry) {
    const EntryResumeSheet = (
      require('@/components/EntryResumeSheet') as typeof import('@/components/EntryResumeSheet')
    ).default;
    resumeSheet = (
      <EntryResumeSheet
        entry={pendingEntry}
        navigation={navigation}
        onClose={() => setPendingEntry(null)}
      />
    );
  }

  return { openEntry, resumeSheet };
}
