import { useState, type ReactNode } from 'react';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { LibraryEntry } from '@/data/texts';
import { navigateToEntryStart } from '@/navigation/entryRoutes';

type Navigation = Parameters<typeof navigateToEntryStart>[0];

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
export function useEntryDoor(navigation: Navigation) {
  const { getProgress, isLoading } = useReadingProgress();
  const [pendingEntry, setPendingEntry] = useState<LibraryEntry | null>(null);

  const openEntry = (entry: LibraryEntry) => {
    const progress = isLoading ? undefined : getProgress(entry.id);
    if (progress && progress.verseIndex > 0) {
      setPendingEntry(entry);
      return;
    }
    navigateToEntryStart(navigation, entry);
  };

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
