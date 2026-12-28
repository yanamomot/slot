import { createContext, useContext, useState, type ReactNode } from 'react';

import { NEW_CLOSURE_TIME } from '@/config';
import type { ClockTime } from '@/data/types';
import type { DayKey } from '@/format/date';

// "Закрити день або час" (11.1, 11.6) and its calendar (11.2) share what is being closed, like the
// state of a two-page form.

export type CloseDraft = {
  /** null: not chosen yet; "all": every room. */
  room: string | 'all' | null;
  mode: 'days' | 'time';
  /** The day of a part-of-day closure. */
  day: DayKey;
  start: ClockTime;
  end: ClockTime;
  from: DayKey;
  to: DayKey;
};

/** Which day the calendar sets. */
export type CloseEdge = 'day' | 'from' | 'to';

/** The edge a calendar link names; anything else sets the day of a part-of-day closure. */
export const closeEdgeOf = (value: string | undefined): CloseEdge =>
  value === 'from' || value === 'to' ? value : 'day';

/** The form as it opens: whole days from today, and the room chosen already when there is only one.
 * `roomIds`: the rooms the form offers. */
export const newCloseDraft = (today: DayKey, roomIds: readonly string[]): CloseDraft => ({
  room: roomIds.length === 1 ? (roomIds[0] ?? null) : null,
  mode: 'days',
  day: today,
  ...NEW_CLOSURE_TIME,
  from: today,
  to: today,
});

/** Whether she changed anything in the form, so leaving it asks first. */
export const isCloseDraftChanged = (draft: CloseDraft, today: DayKey, roomIds: readonly string[]): boolean => {
  const fresh = newCloseDraft(today, roomIds);
  return (
    draft.room !== fresh.room ||
    draft.mode !== fresh.mode ||
    draft.day !== fresh.day ||
    draft.start !== fresh.start ||
    draft.end !== fresh.end ||
    draft.from !== fresh.from ||
    draft.to !== fresh.to
  );
};

type CloseDraftValue = {
  draft: CloseDraft;
  update: (change: Partial<CloseDraft>) => void;
};

const CloseDraftContext = createContext<CloseDraftValue | null>(null);

export const CloseDraftProvider = ({
  today,
  roomIds,
  children,
}: {
  today: DayKey;
  roomIds: readonly string[];
  children: ReactNode;
}) => {
  const [draft, setDraft] = useState<CloseDraft>(() => newCloseDraft(today, roomIds));
  const value: CloseDraftValue = { draft, update: (change) => setDraft((current) => ({ ...current, ...change })) };
  return <CloseDraftContext.Provider value={value}>{children}</CloseDraftContext.Provider>;
};

export const useCloseDraft = (): CloseDraftValue => {
  const value = useContext(CloseDraftContext);
  if (!value) {
    throw new Error('useCloseDraft must be used inside <CloseDraftProvider>');
  }
  return value;
};
