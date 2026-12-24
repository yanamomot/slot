import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { demoData } from '../demo';
import { openDatabase } from './open';
import { loadAll, saveChanges, writesSettled, type StoredData } from './repository';

export type LocalDatabase =
  | { status: 'loading' }
  | { status: 'ready'; db: SQLiteDatabase; data: StoredData }
  | { status: 'failed'; error: Error };

const EMPTY: StoredData = {
  rooms: [],
  workingHours: [],
  dailyBreaks: [],
  closures: [],
  services: [],
  patients: [],
  appointments: [],
};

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

/** Opens the database and reads everything, after the writes still on their way. A dev build fills an
 * empty database with the demo day; the real data comes from the cloud (stage 9). */
const openAndLoad = async () => {
  const db = await openOnce();
  await writesSettled();
  const data = await loadAll(db);
  if (__DEV__ && data.rooms.length === 0) {
    await saveChanges(db, EMPTY, demoData);
    return { db, data: demoData };
  }
  return { db, data };
};

/** The local database, opened once when the app starts. */
export const useLocalDatabase = (): LocalDatabase => {
  const [state, setState] = useState<LocalDatabase>({ status: 'loading' });
  useEffect(() => {
    openAndLoad().then(
      ({ db, data }) => setState({ status: 'ready', db, data }),
      (error: unknown) =>
        setState({
          status: 'failed',
          error: error instanceof Error ? error : new Error('Could not open the local database', { cause: error }),
        }),
    );
  }, []);
  return state;
};
