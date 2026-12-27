import type { SQLiteBindValue } from 'expo-sqlite';

/**
 * What the data layer needs from the local database: the part of expo-sqlite's `SQLiteDatabase` it
 * uses, with positional parameters only. The app passes the real database; the tests pass SQLite of
 * Node (`nodeDb.testing.ts`), so the SQL itself is tested, not a mock of it.
 */
export type LocalDb = {
  execAsync(source: string): Promise<void>;
  /** `changes`: the rows the statement wrote. */
  runAsync(source: string, params: SQLiteBindValue[]): Promise<{ changes: number }>;
  /** A statement run many times with other values; finalize it when done. */
  prepareAsync(source: string): Promise<{
    executeAsync(params: SQLiteBindValue[]): Promise<{ changes: number }>;
    finalizeAsync(): Promise<void>;
  }>;
  getAllAsync<T>(source: string, params: SQLiteBindValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SQLiteBindValue[]): Promise<T | null>;
  /** Not exclusive: only the write queue of the data provider may use the connection while it runs. */
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};
