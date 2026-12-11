import { useLibraryEntryNavigation } from '@/components/useLibraryEntryNavigation';
import type { LibraryEntry } from '@/data/texts';
import type { navigateToEntryStart } from '@/navigation/entryRoutes';

export default function HomeReadingChoice({ entry, navigation, openFresh }: {
  entry: LibraryEntry;
  openFresh?: () => void;
  navigation: Parameters<typeof navigateToEntryStart>[0];
}) {
  return useLibraryEntryNavigation(navigation, entry, openFresh).resumeSheet;
}
