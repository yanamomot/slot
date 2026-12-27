import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import type { ClinicState } from '@/data/types';

import { initialRoomDraft, type RoomDraft } from './room';

// The room being edited, shared by its screen (10.1, 10.3) and its hours (10.2, 10.4), like the state
// of a two-page form. Untouched, a room reads as saved; the room screen drops the draft when it closes.

/** A draft and the settings it was started from: a save writes only what differs between the two. */
export type RoomEditing = { base: ClinicState; draft: RoomDraft };

type RoomDraftValue = {
  /** The draft of this room, or the room as `current` has it until something is changed. */
  editFor: (roomId: string, current: ClinicState) => RoomEditing;
  update: (roomId: string, editing: RoomEditing) => void;
  clear: () => void;
};

const RoomDraftContext = createContext<RoomDraftValue | null>(null);

export const RoomDraftProvider = ({ children }: { children: ReactNode }) => {
  const [held, setHeld] = useState<(RoomEditing & { roomId: string }) | null>(null);
  // Stable: the room screen drops the draft in the cleanup of an effect that depends on it.
  const clear = useCallback(() => setHeld(null), []);
  const value: RoomDraftValue = {
    editFor: (roomId, current) =>
      held?.roomId === roomId ? held : { base: current, draft: initialRoomDraft(current, roomId) },
    update: (roomId, editing) => setHeld({ roomId, ...editing }),
    clear,
  };
  return <RoomDraftContext.Provider value={value}>{children}</RoomDraftContext.Provider>;
};

export const useRoomDraft = (): RoomDraftValue => {
  const value = useContext(RoomDraftContext);
  if (!value) {
    throw new Error('useRoomDraft must be used inside <RoomDraftProvider>');
  }
  return value;
};
