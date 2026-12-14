import { createContext } from 'react';

// Only the active Sanatan reader can request an immersive tab layout.
// Other stacks keep their own tab visibility rules.
export const ReaderFocus = createContext<(active: boolean) => void>(() => {});
