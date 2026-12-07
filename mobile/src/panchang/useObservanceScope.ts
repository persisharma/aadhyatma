import { useEffect, useState } from 'react';
import { usePanchangLocation } from '@/contexts/PanchangLocationContext';
import { subscribeObservanceStore } from './observanceStore';

/** Invalidate displayed dates when disk hydration or a cooperative city scan lands. */
export function useObservanceScope() {
  const { location, isLoading } = usePanchangLocation();
  const [revision, setRevision] = useState(0);
  useEffect(() => subscribeObservanceStore(() => setRevision(n => n + 1)), []);
  return { city: isLoading ? null : location, revision };
}
