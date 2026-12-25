import { useFocusEffect, useIsFocused } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { useState } from 'react';

// The one-time hints (14.1 day, 14.2 visit card, 14.3 procedures and rooms). Each shows once and is gone
// after "Зрозуміло". The marks live in the phone's key-value store, outside the database of records, so
// signing out keeps them (docs/tz: ux-50plus).

export type HintKey = 'day' | 'visit' | 'clinic';

export const HINT_KEYS: readonly HintKey[] = ['day', 'visit', 'clinic'];

const storageKey = (key: HintKey): string => `hint-seen-${key}`;

const wasSeen = (key: HintKey): boolean => {
  try {
    return Storage.getItemSync(storageKey(key)) !== null;
  } catch (error: unknown) {
    // A hint that comes back on every start would be worse than one never shown.
    console.error(`Could not read whether hint "${key}" was seen; not showing it`, error);
    return true;
  }
};

/** Marks a hint seen, or not seen again (the dev route slot://dev/hints, for a manual check). */
export const markHint = (key: HintKey, seen: boolean) => {
  try {
    if (seen) Storage.setItemSync(storageKey(key), 'seen');
    else Storage.removeItemSync(storageKey(key));
  } catch (error: unknown) {
    console.error(`Could not save hint "${key}"; it may show once more`, error);
  }
};

/** Whether the hint shows now: never seen, its screen in front and the screen ready for it. */
export const useHint = (key: HintKey, ready: boolean): { visible: boolean; dismiss: () => void } => {
  const [seen, setSeen] = useState(() => wasSeen(key));
  const focused = useIsFocused();
  // Read again whenever the screen comes to the front: a screen left open under another may meet a hint
  // the other one already closed (the same hint on another visit card, slot://dev/hints).
  useFocusEffect(() => {
    setSeen(wasSeen(key));
  });
  return {
    visible: ready && focused && !seen,
    dismiss: () => {
      setSeen(true);
      markHint(key, true);
    },
  };
};
