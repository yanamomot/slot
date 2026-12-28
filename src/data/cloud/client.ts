import { AppError } from '../appError';
import type { Table } from '../db/repository';
import type { CloudCounter, CloudReader } from './pull';
import { failureOf } from './failure';
import type { CloudWriter, Stamp } from './push';
import { supabase } from './supabase';

const isStampRow = (value: unknown): value is { id: string; version: number; updated_at: string } =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'string' &&
  'version' in value &&
  typeof value.version === 'number' &&
  'updated_at' in value &&
  typeof value.updated_at === 'string';

/** Upserts through Supabase as the signed-in user; RLS lets only accounts in `app_users` write. */
export const sendToCloud: CloudWriter = async (table: Table, rows) => {
  const { data, error, status } = await supabase
    .from(table)
    .upsert(rows, { onConflict: 'id' })
    .select('id, version, updated_at');
  if (error) return { ok: false, failure: failureOf(status, `${error.code}: ${error.message}`) };
  const answer: unknown[] = data;
  const stamps: Stamp[] = answer.map((row) => {
    if (!isStampRow(row))
      throw new AppError('cloud-answer-unexpected', `The cloud answered ${table} with an unexpected row`);
    return { id: row.id, version: row.version, updatedAt: row.updated_at };
  });
  return { ok: true, stamps };
};

/** Reads rows newer than a version through Supabase; RLS lets only accounts in `app_users` read. */
export const readFromCloud: CloudReader = async (table, columns, afterVersion, limit) => {
  const { data, error, status } = await supabase
    .from(table)
    .select(columns.join(','))
    .gt('version', afterVersion)
    .order('version')
    .limit(limit);
  if (error) return { ok: false, failure: failureOf(status, `${error.code}: ${error.message}`) };
  const rows: unknown[] = data;
  return { ok: true, rows };
};

/** Counts a table's rows without reading them (a HEAD request); RLS counts only for accounts in `app_users`. */
export const countInCloud: CloudCounter = async (table) => {
  const { count, error, status } = await supabase.from(table).select('version', { count: 'exact', head: true });
  if (error) return { ok: false, failure: failureOf(status, `${error.code}: ${error.message}`) };
  if (count === null) throw new AppError('cloud-answer-unexpected', `The cloud gave no count of ${table}`);
  return { ok: true, count };
};
