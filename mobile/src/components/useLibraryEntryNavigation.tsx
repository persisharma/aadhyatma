import { useCallback, useEffect, useRef, useState } from 'react';
import EntryResumeSheet from '@/components/EntryResumeSheet';
import { useNewContent } from '@/contexts/NewContentContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { LibraryEntry } from '@/data/texts';
import { navigateToEntryStart } from '@/navigation/entryRoutes';

type Navigation = Parameters<typeof navigateToEntryStart>[0] & {
  isFocused?: () => boolean;
  addListener?: (event: 'blur', listener: () => void) => () => void;
};

export function useLibraryEntryNavigation(navigation: Navigation) {
  const { getProgress, isLoading, loadState } = useReadingProgress();
  const { markSeen } = useNewContent();
  const [pendingEntry, setPendingEntry] = useState<LibraryEntry | null>(null);

  const waiting = useRef<LibraryEntry | null>(null);
  const loading = loadState === 'loading' || loadState === 'retrying';
  const openEntry = useCallback((entry: LibraryEntry) => {
    // Never choose page one while a saved position is still being read.
    // On read failure preserve the existing protected reader/retry path.
    const defer = loading && entry.category !== 'theerth' && entry.category !== 'japam';
    waiting.current = defer ? entry : null;
    if (defer) return;
    const progress = isLoading ? undefined : getProgress(entry.id);
    if (progress && progress.verseIndex > 0) {
      setPendingEntry(entry);
      return;
    }
    markSeen(entry.id);
    navigateToEntryStart(navigation, entry);
  }, [loading, isLoading, getProgress, markSeen, navigation]);

  useEffect(() => navigation.addListener?.('blur', () => { waiting.current = null; }), [navigation]);
  useEffect(() => {
    if (loading || !waiting.current) return;
    const entry = waiting.current;
    waiting.current = null;
    if (navigation.isFocused?.() !== false) openEntry(entry);
  }, [loading, navigation, openEntry]);

  const resumeSheet = pendingEntry && (
    <EntryResumeSheet
      entry={pendingEntry}
      navigation={navigation}
      onClose={() => setPendingEntry(null)}
    />
  );

  return { openEntry, resumeSheet };
}
