import { useEffect, useEffectEvent, useState } from 'react';

import { useData } from '@/data/store';
import { writeSavedChange } from '@/features/settings/savedChange';
import { useSync } from '@/features/sync/SyncProvider';
import { useSingleFlight } from '@/hooks/useSingleFlight';

import { clearPhone, isWipeOwed } from './clearPhone';

export type ClearPhone = {
  /** The last try failed: the records are still on the phone. */
  failed: boolean;
  /** The sheet that says so at once; closing it leaves `failed`, which the sign-in screen keeps showing. */
  sheetOpen: boolean;
  closeSheet: () => void;
  /** Tries again; a new failure opens the sheet again. A tap while a try runs does nothing. */
  retry: () => void;
};

/** For the sign-in screen: takes the records off the phone when it opens with a wipe owed (`clearPhone`),
 * also after a restart, and keeps offering it while it fails. */
export const useClearPhone = (): ClearPhone => {
  const { wipeLocal } = useData();
  const { forget, report } = useSync();
  const [failed, setFailed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // A tap while a try runs is ignored; after a failure the next tap tries again.
  const once = useSingleFlight('stay');
  const clear = () =>
    void once(async () => {
      const cleared = await clearPhone({
        wipe: wipeLocal,
        forgetSession: () => {
          forget();
          writeSavedChange(null);
        },
      });
      setFailed(!cleared);
      setSheetOpen(!cleared);
      if (!cleared) report('wipe-failed');
      return cleared;
    });
  const clearIfOwed = useEffectEvent(() => {
    if (isWipeOwed()) clear();
  });
  useEffect(() => clearIfOwed(), []);
  return {
    failed,
    sheetOpen,
    closeSheet: () => setSheetOpen(false),
    retry: () => {
      setSheetOpen(false);
      clear();
    },
  };
};
