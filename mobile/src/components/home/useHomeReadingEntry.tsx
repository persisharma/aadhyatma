import { useState } from 'react';
import type { LibraryEntry } from '@/data/texts';
import type { navigateToEntryStart } from '@/navigation/entryRoutes';

type Navigation = Parameters<typeof navigateToEntryStart>[0];

// Keep the resume sheet and coverage store off Home's startup import graph.
export function useHomeReadingEntry(navigation: Navigation) {
  const [request, setRequest] = useState<{ entry: LibraryEntry; sequence: number; openFresh?: () => void } | null>(null);
  const open = (entry: LibraryEntry, openFresh?: () => void) => {
    setRequest(previous => ({ entry, openFresh, sequence: (previous?.sequence ?? 0) + 1 }));
  };
  if (!request) return { open, sheet: null };
  const Choice = (require('./HomeReadingChoice') as typeof import('./HomeReadingChoice')).default;
  return { open, sheet: <Choice key={request.sequence} navigation={navigation} entry={request.entry} openFresh={request.openFresh} /> };
}
