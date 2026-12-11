import { useCallback, useEffect, useState } from 'react';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import { useResumeSheetCoverage } from '@/components/useResumeSheetCoverage';
import { useNewContent } from '@/contexts/NewContentContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { LibraryEntry } from '@/data/texts';
import { buildEntryStartTarget, isChapteredEntry, navigateToEntryStart, navigateToProgress } from '@/navigation/entryRoutes';
import { formatLocation } from '@/utils/formatLocation';

type Navigation = Parameters<typeof navigateToEntryStart>[0] & {
  isFocused?: () => boolean;
  addListener?: (event: 'blur', callback: () => void) => () => void;
};

export function useLibraryEntryNavigation(navigation: Navigation, requestedEntry?: LibraryEntry, openFresh?: () => void) {
  const { getProgress, clearProgress, clearChapterProgress, loadState } = useReadingProgress();
  const { markSeen } = useNewContent();
  const [pendingEntry, setPendingEntry] = useState<LibraryEntry | null>(null);

  const [waiting, setWaiting] = useState<LibraryEntry | null>(requestedEntry ?? null);
  const openEntry = useCallback((entry: LibraryEntry) => {
    if (loadState === 'loading' || loadState === 'retrying') {
      // Chapter listings can open while storage is unavailable. Their own
      // reader doors carry the existing pre-hydration guard (see #778).
      if (requestedEntry || buildEntryStartTarget(entry)?.screen.endsWith('Reader')) {
        setWaiting(entry);
        return;
      }
    }
    const progress = getProgress(entry.id);
    if (progress && progress.verseIndex > 0) {
      setPendingEntry(entry);
      return;
    }
    markSeen(entry.id);
    if (openFresh) openFresh();
    else navigateToEntryStart(navigation, entry);
  }, [getProgress, loadState, markSeen, navigation, openFresh, requestedEntry]);

  // A slow first read must finish before a whole-book tap chooses page one.
  // Never replay a tap after the user has left its originating screen.
  useEffect(() => {
    if (waiting) return navigation.addListener?.('blur', () => setWaiting(null));
  }, [waiting, navigation]);
  useEffect(() => {
    if (!waiting || loadState === 'loading' || loadState === 'retrying') return;
    setWaiting(null);
    if (navigation.isFocused?.() !== false) openEntry(waiting);
  }, [waiting, loadState, navigation, openEntry]);

  const pendingProgress = pendingEntry ? getProgress(pendingEntry.id) : undefined;
  const location = pendingProgress ? formatLocation(pendingProgress) : null;
  const resumeCoverage = useResumeSheetCoverage(pendingEntry, pendingProgress, navigation, () => {
    if (pendingEntry) markSeen(pendingEntry.id);
    setPendingEntry(null);
  });

  const resumeSheet = pendingEntry && pendingProgress && location && (
    <ResumeReadingSheet
      visible
      titleHi={pendingEntry.nameHi}
      titleEn={pendingEntry.nameEn}
      locationHi={location.hi}
      locationEn={location.en}
      onResume={() => {
        const progress = pendingProgress;
        markSeen(pendingEntry.id);
        setPendingEntry(null);
        navigateToProgress(navigation, progress);
      }}
      onStartOver={() => {
        const entry = pendingEntry;
        const progress = pendingProgress;
        markSeen(entry.id);
        setPendingEntry(null);
        if (isChapteredEntry(entry) && progress?.chapter != null) {
          // Reset only the chapter being resumed; keep sibling chapters'
          // bookmarks, and land back on the subsection list via the reader.
          clearChapterProgress(entry.id, progress.chapter);
          navigateToProgress(navigation, { ...progress, verseIndex: 0 });
        } else {
          clearProgress(entry.id);
          navigateToEntryStart(navigation, entry);
        }
      }}
      onDismiss={() => setPendingEntry(null)}
      {...resumeCoverage}
    />
  );

  return { openEntry, resumeSheet };
}
