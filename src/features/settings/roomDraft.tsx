import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import type { RoomDraft } from './room';

// The room being edited, shared by its screen (10.1, 10.3) and its hours (10.2, 10.4), like the state
// of a two-page form. Untouched, a room reads as saved; the room screen drops the draft when it closes.

type RoomDraftValue = {
  /** The draft of this room, or the given starting point until something is changed. */
  draftFor: (roomId: string, initial: RoomDraft) => RoomDraft;
  update: (roomId: string, draft: RoomDraft) => void;
  clear: () => void;
};

const RoomDraftContext = createContext<RoomDraftValue | null>(null);

export const RoomDraftProvider = ({ children }: { children: ReactNode }) => {
  const [held, setHeld] = useState<{ roomId: string; draft: RoomDraft } | null>(null);
  // Stable: the room screen drops the draft in the cleanup of an effect that depends on it.
  const clear = useCallback(() => setHeld(null), []);
  const value: RoomDraftValue = {
    draftFor: (roomId, initial) => (held?.roomId === roomId ? held.draft : initial),
    update: (roomId, draft) => setHeld({ roomId, draft }),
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
