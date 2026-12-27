import type { LocalDb } from '../db/local';
import { PULL_TABLES, pullChanges, pullFailure, type PullResult } from './pull';
import type { Cloud } from './sync';

/** How far a restore is: rows read of the rows the cloud holds. */
export type RestoreProgress = { loaded: number; total: number };

/**
 * Brings the cloud's records to a phone that holds none (13.4): a new install, a sign-out, a lost key
 * (docs: reliability). The total is counted first, so the screen shows "Завантажено X з Y записів".
 */
export const restoreFromCloud = async (
  db: LocalDb,
  cloud: Cloud,
  onProgress: (progress: RestoreProgress) => void,
): Promise<PullResult> => {
  let total = 0;
  for (const table of PULL_TABLES) {
    const answer = await cloud.count(table);
    if (!answer.ok) return pullFailure(table, answer.failure);
    total += answer.count;
  }
  let loaded = 0;
  onProgress({ loaded, total });
  return pullChanges(db, cloud.read, {
    fromScratch: true,
    onRows: (count) => {
      loaded += count;
      // A row written while the restore reads would take the count past the total.
      onProgress({ loaded, total: Math.max(total, loaded) });
    },
  });
};
