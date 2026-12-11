import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import { useResumeSheetCoverage } from '@/components/useResumeSheetCoverage';
import { useNewContent } from '@/contexts/NewContentContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { LibraryEntry } from '@/data/texts';
import { isChapteredEntry, navigateToEntryStart, navigateToProgress } from '@/navigation/entryRoutes';
import { formatLocation } from '@/utils/formatLocation';

type Navigation = Parameters<typeof navigateToEntryStart>[0];

/**
 * The book-level resume sheet for one library entry (design.md §40), with its
 * Resume / Start Over / coverage wiring. Shared by `useLibraryEntryNavigation`
 * (listings, Search, Pustakalay) and `useEntryDoor` (Home), so every door
 * that opens a text offers the same choices. Renders nothing when the entry
 * has no routable saved place.
 */
export default function EntryResumeSheet({
  entry,
  navigation,
  onClose,
}: {
  entry: LibraryEntry;
  navigation: Navigation;
  onClose: () => void;
}) {
  const { getProgress, clearProgress, clearChapterProgress } = useReadingProgress();
  const { markSeen } = useNewContent();
  const progress = getProgress(entry.id);
  const location = progress ? formatLocation(progress) : null;
  const close = () => {
    markSeen(entry.id);
    onClose();
  };
  const resumeCoverage = useResumeSheetCoverage(entry, progress, navigation, close);
  if (!progress || !location) return null;
  return (
    <ResumeReadingSheet
      visible
      titleHi={entry.nameHi}
      titleEn={entry.nameEn}
      locationHi={location.hi}
      locationEn={location.en}
      onResume={() => {
        close();
        navigateToProgress(navigation, progress);
      }}
      onStartOver={() => {
        close();
        if (isChapteredEntry(entry) && progress.chapter != null) {
          // Reset only the chapter being resumed; keep sibling chapters'
          // bookmarks, and land back on the subsection list via the reader.
          clearChapterProgress(entry.id, progress.chapter);
          navigateToProgress(navigation, { ...progress, verseIndex: 0 });
        } else {
          clearProgress(entry.id);
          navigateToEntryStart(navigation, entry);
        }
      }}
      onDismiss={onClose}
      {...resumeCoverage}
    />
  );
}
