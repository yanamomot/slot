import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { hasPulled } from '../cloud/pull';
import { openDatabase } from './open';
import { loadAll, writesSettled, type StoredData } from './repository';

export type LocalDatabase =
  | { status: 'loading' }
  | { status: 'ready'; db: SQLiteDatabase; data: StoredData; restored: boolean }
  | { status: 'failed'; error: Error };

// One connection for the whole app: a remount (a reload of the code, "Спробувати ще раз") must not
// open a second one, nor make a second key on the first launch. A failed opening is tried again.
let opening: Promise<SQLiteDatabase> | null = null;
const openOnce = () => {
  opening ??= openDatabase().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
};

/** Opens the database and reads everything, after the writes still on their way. An empty phone gets
 * its records from the cloud by a restore (13.4); for a dev build that is the demo day slot-test holds. */
const openAndLoad = async () => {
  const db = await openOnce();
  await writesSettled();
  return { db, data: await loadAll(db), restored: await hasPulled(db) };
};

/** The local database, opened once when the app starts. */
export const useLocalDatabase = (): LocalDatabase => {
  const [state, setState] = useState<LocalDatabase>({ status: 'loading' });
  useEffect(() => {
    openAndLoad().then(
      ({ db, data, restored }) => setState({ status: 'ready', db, data, restored }),
      (error: unknown) =>
        setState({
          status: 'failed',
          error: error instanceof Error ? error : new Error('Could not open the local database', { cause: error }),
        }),
    );
  }, []);
  return state;
};
