import { subDays, subMonths } from 'date-fns';

import { RETENTION_CLEANUP_EVERY_MS, RETENTION_TRACE_DAYS } from '@/config';
import { clinicIso } from '@/format/date';

import { AppError } from '../appError';
import type { LocalDb } from './local';
import { queueWrite, TABLES, type Table } from './repository';

// The phone's half of the sliding window (docs: data rules): the same rules the server runs each night
// (supabase/migrations/*_retention.sql), because a row the server deletes for good leaves no trace to
// pull. The months come from the settings the cloud sent, never from the code. Nothing goes into the
// outbox, and a row still waiting for the cloud is never touched: it exists nowhere else yet. A row the
// cloud refused is taken with its outbox entry once it is outside the window: the cloud would delete it
// anyway, and kept, it would be refused on every sync for good (a visit whose service the cloud purged).
// The phone's clock may be wrong, and a delete here is not undone by a pull, so "now" is never later than
// the newest stamp the server has given a row of this phone.

const LAST_CLEANUP = 'last_cleanup';

/** Not waiting for the cloud (never queued, or refused by it): the rows a cleanup may take. */
const notWaiting = (table: string) =>
  `NOT EXISTS (SELECT 1 FROM outbox WHERE table_name = '${table}' AND row_id = ${table}.id AND rejected IS NULL)`;

/** The moments a rule compares with, each bound where its `?` stands. */
type Limits = { cutoff: string; cutoffDay: string; trace: string };
type Rule = {
  table: Table;
  where: string;
  params: (limits: Limits) => string[];
  /** `where` for a row whose visits are still here though the server, going by the dates, deleted them. */
  goneWhere?: string;
};

// Old by the server's stamp; a row the cloud has not stamped yet is never old.
const OLD_TRACE = 'deleted = 1 AND julianday(updated_at) < julianday(?)';

const RULES: readonly Rule[] = [
  {
    table: 'appointments',
    where: `(julianday(starts_at) < julianday(?) OR ${OLD_TRACE})`,
    params: ({ cutoff, trace }) => [cutoff, trace],
  },
  { table: 'closures', where: `(date_to < ? OR ${OLD_TRACE})`, params: ({ cutoffDay, trace }) => [cutoffDay, trace] },
  { table: 'working_hours', where: OLD_TRACE, params: ({ trace }) => [trace] },
  { table: 'daily_breaks', where: OLD_TRACE, params: ({ trace }) => [trace] },
  {
    table: 'patients',
    where: `NOT EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = patients.id)
      AND (julianday(updated_at) < julianday(?) OR ${OLD_TRACE})`,
    goneWhere: `NOT EXISTS (SELECT 1 FROM appointments a
        WHERE a.patient_id = patients.id AND julianday(a.starts_at) >= julianday(?))
      AND (julianday(updated_at) < julianday(?) OR ${OLD_TRACE})`,
    params: ({ cutoff, trace }) => [cutoff, trace],
  },
  // A visit keeps its add-ons as a copy, so an add-on's trace never waits for visits.
  { table: 'service_addons', where: OLD_TRACE, params: ({ trace }) => [trace] },
  {
    table: 'services',
    where: `${OLD_TRACE}
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.service_id = services.id)
      AND NOT EXISTS (SELECT 1 FROM service_addons s WHERE s.service_id = services.id)`,
    params: ({ trace }) => [trace],
  },
  {
    table: 'rooms',
    where: `${OLD_TRACE}
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.room_id = rooms.id)
      AND NOT EXISTS (SELECT 1 FROM services s WHERE s.room_id = rooms.id)
      AND NOT EXISTS (SELECT 1 FROM working_hours h WHERE h.room_id = rooms.id)
      AND NOT EXISTS (SELECT 1 FROM daily_breaks b WHERE b.room_id = rooms.id)
      AND NOT EXISTS (SELECT 1 FROM closures c WHERE c.room_id = rooms.id)`,
    params: ({ trace }) => [trace],
  },
];

const readMonths = async (db: LocalDb): Promise<number | null> => {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'retention_months' AND deleted = 0",
    [],
  );
  if (row === null) return null;
  const months = Number(row.value);
  if (!Number.isInteger(months) || months < 1) {
    throw new AppError('bad-setting', `settings.retention_months is not a whole number of months: ${row.value}`);
  }
  return months;
};

/** The newest moment the server has stamped on a row of this phone (ms), or null before any: the latest
 * time the phone can be sure has passed. */
export const newestStamp = async (db: LocalDb): Promise<number | null> => {
  // Julian day 2440587.5 is 1970-01-01T00:00:00Z.
  const newestOf = [...TABLES, 'settings'].map((table) => `SELECT max(julianday(updated_at)) AS day FROM ${table}`);
  const row = await db.getFirstAsync<{ ms: number | null }>(
    `SELECT CAST((max(day) - 2440587.5) * 86400000 AS INTEGER) AS ms FROM (${newestOf.join(' UNION ALL ')})`,
    [],
  );
  return row?.ms ?? null;
};

/** The latest moment the phone can be sure has passed: its clock, but never later than the newest stamp of
 * the server, as the clock may be ahead. */
export const provenNow = async (db: LocalDb, phoneNow: Date): Promise<Date> => {
  const stamp = await newestStamp(db);
  return stamp === null ? phoneNow : new Date(Math.min(phoneNow.getTime(), stamp));
};

/** When the phone last cleaned up (ms), or null if never. */
export const lastCleanup = (db: LocalDb): Promise<number | null> =>
  queueWrite(async () => {
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [LAST_CLEANUP]);
    return row === null ? null : Number(row.value);
  });

/** Whether a cleanup should run. One "last run" later than now was written by a clock that was ahead, and
 * must not hold the cleanups back until that date comes. */
export const cleanupDue = (last: number | null, now: number): boolean =>
  last === null || now < last || now - last >= RETENTION_CLEANUP_EVERY_MS;

const limitsAt = (now: Date, months: number): Limits => {
  const cutoff = clinicIso(subMonths(now, months));
  return {
    cutoff,
    cutoffDay: cutoff.slice(0, 'YYYY-MM-DD'.length),
    trace: clinicIso(subDays(now, RETENTION_TRACE_DAYS)),
  };
};

/**
 * Whether the server's cleanup has taken such a row by `now`, so the cloud not having it means nothing. A
 * reason to hold a send back, never to delete. `now` must be a time the server has reached for sure (its
 * own, or `provenNow`): by a clock ahead, recent rows would look purged and never be sent.
 */
export const goneFromCloud = async (db: LocalDb, table: Table, id: string, now: Date): Promise<boolean> => {
  const months = await readMonths(db);
  const rule = RULES.find((entry) => entry.table === table);
  if (!rule) throw new Error(`No retention rule for ${table}`);
  if (months === null) return false;
  const limits = limitsAt(now, months);
  const params = rule.params(limits);
  const row = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM ${table} WHERE id = ? AND ${rule.goneWhere ?? rule.where}`,
    [id, ...(rule.goneWhere ? [limits.cutoff, ...params] : params)],
  );
  return row !== null;
};

/**
 * Deletes for good the rows outside the window, inside the caller's transaction, and gives how many went;
 * null while the phone has no settings or no stamp of the server yet, and so no window.
 */
export const deleteExpired = async (db: LocalDb, now: Date): Promise<number | null> => {
  const months = await readMonths(db);
  const stamp = await newestStamp(db);
  if (months === null || stamp === null) return null;
  const limits = limitsAt(new Date(Math.min(now.getTime(), stamp)), months);
  let deleted = 0;
  for (const { table, where, params } of RULES) {
    const { changes } = await db.runAsync(
      `DELETE FROM ${table} WHERE ${where} AND ${notWaiting(table)}`,
      params(limits),
    );
    deleted += changes;
    // The refusals of the rows just taken: nothing is left to send.
    await db.runAsync(
      `DELETE FROM outbox WHERE table_name = ? AND rejected IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM ${table} WHERE id = outbox.row_id)`,
      [table],
    );
  }
  return deleted;
};

/** The daily cleanup: `deleteExpired` in one transaction, remembered when it had a window to work with. */
export const applyRetention = (db: LocalDb, now: Date): Promise<number | null> =>
  queueWrite(async () => {
    let deleted: number | null = null;
    await db.withTransactionAsync(async () => {
      deleted = await deleteExpired(db, now);
      if (deleted === null) return;
      await db.runAsync(
        'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        [LAST_CLEANUP, String(now.getTime())],
      );
    });
    return deleted;
  });
