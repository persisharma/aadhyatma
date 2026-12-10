import { useState } from 'react';
import EntryResumeSheet from '@/components/EntryResumeSheet';
import { useNewContent } from '@/contexts/NewContentContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { LibraryEntry } from '@/data/texts';
import { navigateToEntryStart } from '@/navigation/entryRoutes';

type Navigation = Parameters<typeof navigateToEntryStart>[0];

export function useLibraryEntryNavigation(navigation: Navigation) {
  const { getProgress, isLoading } = useReadingProgress();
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

  const resumeSheet = pendingEntry && (
    <EntryResumeSheet
      entry={pendingEntry}
      navigation={navigation}
      onClose={() => setPendingEntry(null)}
    />
  );

  return { openEntry, resumeSheet };
}
