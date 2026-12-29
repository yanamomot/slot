import { createContext, useContext } from 'react';

import type { DataContextValue } from './store';

/** What a screen shows while it leaves after a save: `hold` keeps the data of the moment she tapped,
 * `release` goes back to the live data (`ScreenDataProvider` in `store.tsx`). Kept apart from the store,
 * so a hook that holds a screen does not load the store and its cloud client. */
export type ScreenHold = { hold: () => void; release: () => void };

export const ScreenHoldContext = createContext<(ScreenHold & { held: DataContextValue | null }) | null>(null);

/** The hold of the screen this runs in, or null outside a screen. */
export const useScreenHold = (): ScreenHold | null => useContext(ScreenHoldContext);
