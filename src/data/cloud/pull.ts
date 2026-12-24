import { z } from 'zod';

import { SYNC_BATCH_ROWS, SYNC_PULL_OVERLAP } from '@/config';
import { clinicIso } from '@/format/date';

import type { LocalDb } from '../db/local';
import { COLUMNS, queueWrite, TABLES, type Table } from '../db/repository';
import { isRoomColor } from '../db/rows';
import type { CloudFailure } from './push';

/** The tables the phone reads from the cloud: the records, and the settings shared with the server. */
export type PullTable = Table | 'settings';
export const PULL_TABLES: readonly PullTable[] = [...TABLES, 'settings'];

/** A row as the local table keeps it: text, numbers (1/0 for booleans) and nulls. */
export type LocalRow = Record<string, string | number | null>;

/** Reads the rows of one table with a version above `afterVersion`, the oldest first, at most `limit`. */
export type CloudReader = (
  table: PullTable,
  columns: readonly string[],
  afterVersion: number,
  limit: number,
) => Promise<{ ok: true; rows: unknown[] } | { ok: false; failure: CloudFailure }>;

/** How a pull ended. `invalid`: the cloud sent a row the phone cannot take, so nothing was applied. */
export type PullResult =
  | { kind: 'done'; changed: number }
  | { kind: Exclude<CloudFailure['kind'], 'rejected'> }
  | { kind: 'invalid'; message: string };

const SYNC_COLUMNS = ['created_at', 'updated_at', 'version', 'deleted'] as const;
const keyOf = (table: PullTable) => (table === 'settings' ? 'key' : 'id');
const columnsOf = (table: PullTable): readonly string[] =>
  table === 'settings' ? ['key', 'value', ...SYNC_COLUMNS] : [...COLUMNS[table], ...SYNC_COLUMNS];

// The cloud's types brought to the forms the phone writes itself (docs: data): times "HH:MM", moments
// in the clinic's zone with its offset, booleans as 1/0.
const flag = z.boolean().transform((value) => (value ? 1 : 0));
const clock = z
  .string()
  .regex(/^\d{2}:\d{2}:00$/)
  .transform((value) => value.slice(0, 'HH:MM'.length));
const moment = z.iso.datetime({ offset: true }).transform(clinicIso);
const minutes = z.number().int().positive();
const kopecks = z.number().int().nonnegative();
const sync = {
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
  version: z.number().int().positive(),
  deleted: flag,
};

const SCHEMAS = {
  rooms: z.object({
    id: z.uuid(),
    name: z.string().min(1),
    color: z.string().refine(isRoomColor),
    hidden: flag,
    ...sync,
  }),
  working_hours: z.object({
    id: z.uuid(),
    room_id: z.uuid(),
    weekday: z.number().int().min(1).max(7),
    start: clock,
    end: clock,
    ...sync,
  }),
  daily_breaks: z.object({ id: z.uuid(), room_id: z.uuid(), start: clock, end: clock, ...sync }),
  services: z.object({
    id: z.uuid(),
    room_id: z.uuid(),
    name: z.string().min(1),
    duration_min: minutes,
    price_kop: kopecks,
    hidden: flag,
    ...sync,
  }),
  patients: z.object({
    id: z.uuid(),
    name: z.string().min(1),
    phone_e164: z.string().regex(/^\+[1-9]\d{6,14}$/),
    ...sync,
  }),
  appointments: z.object({
    id: z.uuid(),
    patient_id: z.uuid(),
    service_id: z.uuid(),
    room_id: z.uuid(),
    starts_at: moment,
    duration_min: minutes,
    price_kop: kopecks,
    status: z.enum(['active', 'cancelled']),
    attended: flag.nullable(),
    reminder: z.enum(['confirmed', 'no_answer']).nullable(),
    reminder_at: moment.nullable(),
    ...sync,
  }),
  closures: z.object({
    id: z.uuid(),
    room_id: z.uuid().nullable(),
    date_from: z.iso.date(),
    date_to: z.iso.date(),
    start: clock.nullable(),
    end: clock.nullable(),
    ...sync,
  }),
  settings: z.object({ key: z.string().min(1), value: z.string(), ...sync }),
} satisfies { [T in PullTable]: z.ZodType<LocalRow> };

type Pulled = { table: PullTable; rows: LocalRow[] };

/** Reads every table's rows newer than `fromVersion`, page by page. */
const readNewer = async (
  read: CloudReader,
  fromVersion: number,
  onRows: (count: number) => void,
): Promise<{ ok: true; pulled: Pulled[] } | { ok: false; result: PullResult }> => {
  const pulled: Pulled[] = [];
  for (const table of PULL_TABLES) {
    const rows: LocalRow[] = [];
    let after = fromVersion;
    for (;;) {
      const answer = await read(table, columnsOf(table), after, SYNC_BATCH_ROWS);
      if (!answer.ok) {
        // A read the cloud refuses is not about one row the phone can set apart: the pull cannot go on.
        if (answer.failure.kind === 'rejected')
          return { ok: false, result: { kind: 'invalid', message: answer.failure.message } };
        return { ok: false, result: { kind: answer.failure.kind } };
      }
      for (const raw of answer.rows) {
        const parsed = SCHEMAS[table].safeParse(raw);
        if (!parsed.success) {
          const message = `${table}: ${z.prettifyError(parsed.error)}`;
          console.error('The cloud sent a row the phone cannot take; nothing was applied', message);
          return { ok: false, result: { kind: 'invalid', message } };
        }
        rows.push(parsed.data);
      }
      onRows(answer.rows.length);
      const last = rows.at(-1);
      if (answer.rows.length < SYNC_BATCH_ROWS || !last) break;
      after = Number(last.version);
    }
    pulled.push({ table, rows });
  }
  return { ok: true, pulled };
};

const LAST_VERSION = 'last_version';

const readLastVersion = async (db: LocalDb): Promise<number> => {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [LAST_VERSION]);
  return row === null ? 0 : Number(row.value);
};

/** Writes pulled rows the phone does not know yet. A row still queued for the cloud is left as it is:
 * the phone's change is newer and goes up with the next push (docs: reliability, K4). */
const applyRows = async (db: LocalDb, { table, rows }: Pulled): Promise<number> => {
  const key = keyOf(table);
  const columns = columnsOf(table);
  const names = columns.map((column) => `"${column}"`).join(', ');
  const slots = columns.map(() => '?').join(', ');
  const updates = columns
    .filter((column) => column !== key)
    .map((column) => `"${column}" = excluded."${column}"`)
    .join(', ');
  const upsert = `INSERT INTO ${table} (${names}) VALUES (${slots})
    ON CONFLICT (${key}) DO UPDATE SET ${updates}
    WHERE excluded.version > coalesce(${table}.version, 0)
      AND NOT EXISTS (SELECT 1 FROM outbox WHERE table_name = '${table}' AND row_id = excluded.${key})`;
  let changed = 0;
  for (const row of rows) {
    const { changes } = await db.runAsync(
      upsert,
      columns.map((column) => row[column] ?? null),
    );
    changed += changes;
  }
  return changed;
};

/**
 * Takes the cloud's changes into the local database (docs: reliability, sync): every row with a version
 * above the last one read, less an overlap, because transactions of the cloud may become visible out of
 * the order of their versions. Rows already known are skipped by their version. All tables are read
 * first and written in one transaction, so the phone never holds half of a pull.
 * `onRows` counts the rows read, for the progress of a restore.
 */
export const pullChanges = async (
  db: LocalDb,
  read: CloudReader,
  onRows: (count: number) => void = () => undefined,
): Promise<PullResult> => {
  const last = await queueWrite(() => readLastVersion(db));
  const answer = await readNewer(read, Math.max(0, last - SYNC_PULL_OVERLAP), onRows);
  if (!answer.ok) return answer.result;
  const newest = answer.pulled
    .flatMap(({ rows }) => rows)
    .reduce((highest, row) => Math.max(highest, Number(row.version)), last);
  let changed = 0;
  await queueWrite(() =>
    db.withTransactionAsync(async () => {
      for (const pulled of answer.pulled) changed += await applyRows(db, pulled);
      await db.runAsync(
        'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        [LAST_VERSION, String(newest)],
      );
    }),
  );
  return { kind: 'done', changed };
};
