// Node tests, the compiler itself and Metro development use the live source.
// For a release Metro selects the immutable index generated for this bundle.
import type { SearchSnapshot } from './searchPostings';
export const snapshot: SearchSnapshot | null = null;
