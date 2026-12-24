import { createContext, useContext, useState, type ReactNode } from 'react';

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
};

type MoveDraftValue = {
  draft: MoveDraft;
  /** Another procedure: a time picked for the old one no longer fits. */
  chooseService: (serviceId: string) => void;
  browse: (day: DayKey) => void;
  pick: (slot: Slot) => void;
};

const MoveDraftContext = createContext<MoveDraftValue | null>(null);

export const MoveDraftProvider = ({
  serviceId,
  day,
  children,
}: {
  serviceId: string;
  day: DayKey;
  children: ReactNode;
}) => {
  const [draft, setDraft] = useState<MoveDraft>({ serviceId, browseDay: day, slot: null });
  const value: MoveDraftValue = {
    draft,
    chooseService: (next) =>
      setDraft((current) => (current.serviceId === next ? current : { ...current, serviceId: next, slot: null })),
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
