import { getRandomBytesAsync } from 'expo-crypto';
import { getItemAsync, setItemAsync } from 'expo-secure-store';
import { deleteDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_KEY_BYTES } from '@/config';
import { reportProblem } from '@/features/crashes/reportProblem';

import { migrate } from './migrate';

// The local database is encrypted with SQLCipher. Its key is made on the first launch and kept in the
// Android keystore (expo-secure-store), never in the code or next to the file (docs: reliability).

const DATABASE_NAME = 'slot.db';
const KEY_NAME = 'database-key';
const HEX_KEY = new RegExp(`^[0-9a-f]{${DATABASE_KEY_BYTES * 2}}$`);

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const saveKey = (key: string) => setItemAsync(KEY_NAME, key);

/** The stored key, or a new one, not saved yet. */
const readKey = async (): Promise<{ key: string; isNew: boolean }> => {
  const stored = await getItemAsync(KEY_NAME);
  if (stored !== null) {
    if (!HEX_KEY.test(stored)) {
      throw new Error('The stored database key has a wrong format');
    }
    return { key: stored, isNew: false };
  }
  return { key: toHex(await getRandomBytesAsync(DATABASE_KEY_BYTES)), isNew: true };
};

/** Runs a step on an open database, closing it when the step fails, so a retry starts clean. */
const orClose = async <T>(db: SQLiteDatabase, step: () => Promise<T>): Promise<T> => {
  try {
    return await step();
  } catch (error: unknown) {
    await db.closeAsync().catch((closeError: unknown) => {
      console.error('Could not close the local database after a failure', closeError);
    });
    throw error;
  }
};

/** Opens the file with the key. Without SQLCipher in the build `PRAGMA key` does nothing and throws
 * nothing, so the build is checked first: the app never works on an unencrypted database. */
const openWithKey = async (key: string): Promise<SQLiteDatabase> => {
  const db = await openDatabaseAsync(DATABASE_NAME);
  await orClose(db, async () => {
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (cipher === null) {
      throw new Error('SQLCipher is missing from this build: the database would not be encrypted');
    }
    // A raw key in hex (checked above), so SQLCipher skips deriving one from a password.
    await db.execAsync(`PRAGMA key = "x'${key}'"`);
  });
  return db;
};

// SQLite's answer (SQLITE_NOTADB) when the file was encrypted with another key.
const NOT_A_DATABASE = /not a database/i;

/** Whether the file opens with this key. Only a wrong key answers false; any other failure (a locked
 * file, a full disk) is thrown, so it never leads to deleting the database. */
const isReadable = async (db: SQLiteDatabase): Promise<boolean> => {
  try {
    await db.getFirstAsync('SELECT count(*) FROM sqlite_master');
    return true;
  } catch (error: unknown) {
    if (error instanceof Error && NOT_A_DATABASE.test(error.message)) return false;
    throw error;
  }
};

/** Opens the local database, ready to read and write. */
export const openDatabase = async (): Promise<SQLiteDatabase> => {
  const { key, isNew } = await readKey();
  let db = await openWithKey(key);
  if (!(await orClose(db, () => isReadable(db)))) {
    await db.closeAsync();
    if (!isNew) {
      throw new Error('The local database cannot be read with its key');
    }
    // The key is new but a file is left from before: Android wiped the app's keys. Without its key
    // nothing in it can be read, so it goes; the cloud restores the data (13.4, stage 9).
    reportProblem('The database key was lost', 'deleting the local database it encrypted');
    await deleteDatabaseAsync(DATABASE_NAME);
    db = await openWithKey(key);
  }
  await orClose(db, async () => {
    // Saved only now, over a readable file and before anything is written to it: an app that dies while
    // the old file is being deleted makes another key next time, instead of failing on that file for ever.
    if (isNew) await saveKey(key);
    await db.execAsync('PRAGMA journal_mode = WAL');
    await migrate(db);
  });
  return db;
};
