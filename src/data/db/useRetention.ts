import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

import { reportError } from '@/features/crashes/reportProblem';

import type { LocalDb } from './local';
import { applyRetention, cleanupDue, lastCleanup } from './retention';

/**
 * The sliding window on the phone (docs: data rules): on start and on a return to the app, at most once
 * a day. `reload` reads the records again after a cleanup took some. A failed cleanup changes nothing
 * and is tried at the next chance; the day goes on without it.
 */
export const useRetention = (db: LocalDb, reload: () => Promise<void>) => {
  const cleanUpIfDue = useEffectEvent(async () => {
    if (!cleanupDue(await lastCleanup(db), Date.now())) return;
    const deleted = await applyRetention(db, new Date());
    if (deleted !== null && deleted > 0) await reload();
  });
  useEffect(() => {
    const run = () => {
      cleanUpIfDue().catch((error: unknown) => {
        reportError('Could not clean up the records older than the retention window', error);
      });
    };
    run();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') run();
    });
    return () => subscription.remove();
  }, []);
};
