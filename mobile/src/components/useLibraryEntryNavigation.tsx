import { useState } from 'react';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import { useResumeSheetCoverage } from '@/components/useResumeSheetCoverage';
import { useNewContent } from '@/contexts/NewContentContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { LibraryEntry } from '@/data/texts';
import { isChapteredEntry, navigateToEntryStart, navigateToProgress } from '@/navigation/entryRoutes';
import { formatLocation } from '@/utils/formatLocation';

type Navigation = Parameters<typeof navigateToEntryStart>[0];

export function useLibraryEntryNavigation(navigation: Navigation) {
  const { getProgress, clearProgress, clearChapterProgress, isLoading } = useReadingProgress();
  const { markSeen } = useNewContent();
  const [pendingEntry, setPendingEntry] = useState<LibraryEntry | null>(null);

  const openEntry = (entry: LibraryEntry) => {
    const progress = isLoading ? undefined : getProgress(entry.id);
    if (progress && progress.verseIndex > 0) {
      setPendingEntry(entry);
      return;
    }
    markSeen(entry.id);
    navigateToEntryStart(navigation, entry);
  };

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
