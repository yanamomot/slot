import { createContext, useContext, useState, type ReactNode } from 'react';

import type { AddonPick } from '@/data/types';
import type { DayKey } from '@/format/date';

import type { Slot } from '../booking/slots';

// The move of one visit across its two steps (5.2, 5.3), held in the layout of /visit/[id] like the
// state of a two-page form; leaving the card drops it.

export type MoveDraft = {
  /** The procedure after the move; the visit's own one until another is picked (5.2). */
  serviceId: string;
  /** The day whose free time step 2 shows; the calendar (5.4) changes it. */
  browseDay: DayKey;
  /** The new time, null until one is tapped. */
  slot: Slot | null;
  /** The add-ons the visit will have: its own while the procedure stays, none for another one. */
  addons: readonly AddonPick[];
};

/** Where the card was opened from, when a move or a cancel goes back there and not to the visit's day:
 * the reminder calls, or step 1 of a booking. */
export type CardOrigin = 'reminders' | 'booking';

type MoveDraftValue = {
  draft: MoveDraft;
  from: CardOrigin | undefined;
  /** Another procedure: a time picked for the old one no longer fits, and its add-ons were the old one's. */
  chooseService: (serviceId: string) => void;
  /** Other add-ons: the length changes, so a time already picked goes. */
  setAddons: (addons: readonly AddonPick[]) => void;
  /** A fresh move from the card: the visit's own procedure and day, with these add-ons. Whatever an
   * earlier move left behind and was not saved goes. */
  startMove: (addons: readonly AddonPick[]) => void;
  browse: (day: DayKey) => void;
  pick: (slot: Slot) => void;
};

const MoveDraftContext = createContext<MoveDraftValue | null>(null);

export const MoveDraftProvider = ({
  serviceId,
  addons,
  day,
  from,
  children,
}: {
  serviceId: string;
  addons: readonly AddonPick[];
  day: DayKey;
  from: CardOrigin | undefined;
  children: ReactNode;
}) => {
  const [draft, setDraft] = useState<MoveDraft>({ serviceId, browseDay: day, slot: null, addons });
  const value: MoveDraftValue = {
    draft,
    from,
    chooseService: (next) =>
      setDraft((current) =>
        current.serviceId === next
          ? current
          : // Back to the visit's own procedure, its own add-ons come back.
            { ...current, serviceId: next, slot: null, addons: next === serviceId ? addons : [] },
      ),
    setAddons: (next) => setDraft((current) => ({ ...current, addons: next, slot: null })),
    startMove: (next) => setDraft({ serviceId, browseDay: day, slot: null, addons: next }),
    browse: (browseDay) => setDraft((current) => ({ ...current, browseDay })),
    pick: (slot) => setDraft((current) => ({ ...current, slot })),
  };
  return <MoveDraftContext.Provider value={value}>{children}</MoveDraftContext.Provider>;
};

export const useMoveDraft = (): MoveDraftValue => {
  const value = useContext(MoveDraftContext);
  if (!value) {
    throw new Error('useMoveDraft must be used inside <MoveDraftProvider>');
  }
  return value;
};
