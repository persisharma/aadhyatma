import { useEntryDoor } from '@/components/useEntryDoor';
import { useNewContent } from '@/contexts/NewContentContext';

export function useLibraryEntryNavigation(navigation: Parameters<typeof useEntryDoor>[0]) {
  const { markSeen } = useNewContent();
  return useEntryDoor(navigation, { allowListingsWhileLoading: true, markSeenOnStart: markSeen });
}
