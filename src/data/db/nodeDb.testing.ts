/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { SQLiteBindValue } from 'expo-sqlite';

import type { LocalDb } from './local';

const input = (value: SQLiteBindValue): SQLInputValue => {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return value;
};

/** A SQLite of Node behind the app's `LocalDb`, for tests of the SQL of the data layer: in memory, or in
 * a file for what only a file shows (the write-ahead log). */
export const nodeDb = (path = ':memory:'): LocalDb & { close: () => void } => {
  const db = new DatabaseSync(path);
  const params = (values: SQLiteBindValue[]) => values.map(input);
  return {
    execAsync: async (source) => {
      db.exec(source);
    },
    runAsync: async (source, values) => ({ changes: Number(db.prepare(source).run(...params(values)).changes) }),
    prepareAsync: async (source) => {
      const statement = db.prepare(source);
      return {
        executeAsync: async (values) => ({ changes: Number(statement.run(...params(values)).changes) }),
        // Node frees a statement with its database.
        finalizeAsync: async () => undefined,
      };
    },
    // The rows are what the query selects; the caller names their type, as with expo-sqlite.
    getAllAsync: async <T>(source: string, values: SQLiteBindValue[]) =>
      db.prepare(source).all(...params(values)) as T[],
    getFirstAsync: async <T>(source: string, values: SQLiteBindValue[]) =>
      (db.prepare(source).get(...params(values)) ?? null) as T | null,
    withTransactionAsync: async (task) => {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => db.close(),
  };
};
