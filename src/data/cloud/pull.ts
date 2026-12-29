import { z } from 'zod';

import { SYNC_BATCH_ROWS, SYNC_PULL_OVERLAP } from '@/config';
import { reportProblem } from '@/features/crashes/reportProblem';
import { clinicIso } from '@/format/date';

import { ADDON_PICKS } from '../addons';
import type { LocalDb } from '../db/local';
import { COLUMNS, queueWrite, TABLES, unqueued, type Table } from '../db/repository';
import { isRoomColor } from '../db/rows';
import { codeOf } from './failure';
import { dropConfirmed, freeHourSlots, queueUnsent, type Kept } from './fullReload';
import { serverNow } from './serverClock';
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

/** Counts the rows of one table the cloud holds, deleted ones too: the total of a restore (13.4). */
export type CloudCounter = (
  table: PullTable,
) => Promise<{ ok: true; count: number } | { ok: false; failure: CloudFailure }>;

/** How a pull ended. `requeued`: rows of the phone the cloud did not have, queued for it again. `invalid`: the cloud refused a read or sent a row the phone cannot take, so nothing
 * was applied; `message` says where, with no value of any record. */
export type PullResult =
  | { kind: 'done'; changed: number; requeued: number }
  | { kind: Exclude<CloudFailure['kind'], 'rejected'> }
  | { kind: 'invalid'; message: string };

const invalid = (message: string): Extract<PullResult, { kind: 'invalid' }> => {
  reportProblem('The pull cannot go on', message);
  return { kind: 'invalid', message };
};

/** A read the cloud refuses is not about one row the phone can set apart: the pull cannot go on. */
export const pullFailure = (table: PullTable, failure: CloudFailure): Exclude<PullResult, { kind: 'done' }> =>
  failure.kind === 'rejected' ? invalid(`${table} read refused, ${codeOf(failure.message)}`) : { kind: failure.kind };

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

export const SCHEMAS = {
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
  daily_breaks: z.object({
    id: z.uuid(),
    room_id: z.uuid(),
    weekday: z.number().int().min(1).max(7),
    start: clock,
    end: clock,
    ...sync,
  }),
  services: z.object({
    id: z.uuid(),
    room_id: z.uuid(),
    name: z.string().min(1),
    duration_min: minutes,
    price_kop: kopecks,
    hidden: flag,
    ...sync,
  }),
  service_addons: z.object({
    id: z.uuid(),
    service_id: z.uuid(),
    name: z.string().min(1),
    duration_min: minutes.nullable(),
    price_kop: kopecks.nullable(),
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
    addons: ADDON_PICKS.transform((picks) => JSON.stringify(picks)),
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

/** The id of a row the phone could not read: a UUID carries no record's value and finds the row at once. */
const ROW_ID = z.object({ id: z.uuid() });

type Pulled = { table: PullTable; rows: LocalRow[] };

type Unread = { ok: false; result: Exclude<PullResult, { kind: 'done' }> };

/** Reads one table's rows newer than `fromVersion`, page by page, until a page comes empty: the cloud may
 * cap a page below the limit asked for ("Max rows" of its API), so a short page is not the last one. */
const readTable = async (
  read: CloudReader,
  table: PullTable,
  fromVersion: number,
  onRows: (count: number) => void,
): Promise<({ ok: true } & Pulled) | Unread> => {
  const rows: LocalRow[] = [];
  let after = fromVersion;
  for (;;) {
    const answer = await read(table, columnsOf(table), after, SYNC_BATCH_ROWS);
    if (!answer.ok) return { ok: false, result: pullFailure(table, answer.failure) };
    for (const raw of answer.rows) {
      const parsed = SCHEMAS[table].safeParse(raw);
      if (!parsed.success) {
        const fields = parsed.error.issues.map(({ path, code }) => `${path.join('.')} ${code}`);
        const id = ROW_ID.safeParse(raw);
        const row = id.success ? `${table} row ${id.data.id}` : `${table} row`;
        return { ok: false, result: invalid(`${row} not understood, ${fields.join(', ')}`) };
      }
      rows.push(parsed.data);
    }
    onRows(answer.rows.length);
    const last = rows.at(-1);
    if (answer.rows.length === 0 || !last) return { ok: true, table, rows };
    after = Number(last.version);
  }
};

/** Reads every table at once: a pull is one wait for the network, not one per table. */
const readNewer = async (
  read: CloudReader,
  fromVersion: number,
  onRows: (count: number) => void,
): Promise<{ ok: true; pulled: Pulled[] } | Unread> => {
  const answers = await Promise.all(PULL_TABLES.map((table) => readTable(read, table, fromVersion, onRows)));
  const pulled: Pulled[] = [];
  for (const answer of answers) {
    if (!answer.ok) return answer;
    pulled.push(answer);
  }
  return { ok: true, pulled };
};

const LAST_VERSION = 'last_version';
/** Kept from the moment the cloud is found behind until a full reload commits: the push raises the
 * cloud's version again, so after a stop in between only this still tells that the reload is owed. */
const RELOAD_DUE = 'reload_due';

const readState = (db: LocalDb, key: string) =>
  db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]);

const readLastVersion = async (db: LocalDb): Promise<number | null> => {
  const row = await readState(db, LAST_VERSION);
  return row === null ? null : Number(row.value);
};

const writeState = (db: LocalDb, key: string, value: string) =>
  db.runAsync(
    'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, value],
  );

/** Notes that the next pull must read everything: set before the queue goes up on a cloud behind. */
export const markReloadDue = (db: LocalDb) => queueWrite(() => writeState(db, RELOAD_DUE, '1'));

/** Whether the phone has ever taken the cloud's records. Until then it holds nothing worth showing: a new
 * install, a sign-out or a lost key emptied it, and the records come back by a restore (13.4). */
export const hasPulled = async (db: LocalDb): Promise<boolean> => (await readLastVersion(db)) !== null;

/** Writes pulled rows the phone does not know yet. A row still queued for the cloud is left as it is:
 * the phone's change is newer and goes up with the next push (docs: reliability, K4). */
const applyRows = async (db: LocalDb, { table, rows }: Pulled, onRow: () => void): Promise<number> => {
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
      AND ${unqueued(table, `excluded.${key}`)}`;
  if (rows.length === 0) return 0;
  // Prepared once per table: a restore writes thousands of rows.
  const statement = await db.prepareAsync(upsert);
  let changed = 0;
  try {
    for (const row of rows) {
      const { changes } = await statement.executeAsync(columns.map((column) => row[column] ?? null));
      changed += changes;
      onRow();
    }
  } finally {
    await statement.finalizeAsync();
  }
  return changed;
};

export type PullOptions = {
  /** Reads everything and puts it in place of what the phone holds: a restore, or a phone that missed
   * more than the cloud keeps the traces of deletions for (docs: data rules). Rows still queued stay,
   * and rows the cloud lacks or holds older are queued again (`fullReload.ts`). */
  fromScratch?: boolean;
  /** Counts the rows read, for the progress of a restore. */
  onRows?: (count: number) => void;
  /** How far the writing of the rows read is, a page at a time: the part of a full reload that holds the
   * phone's other writes, shown as 13.4 when it takes long. */
  onApplied?: (applied: number, total: number) => void;
};

/** Writes everything pulled in one go, inside the caller's transaction. In a full reload the phone's rows
 * the cloud does not confirm stay, and are queued for it. */
const applyPulled = async (
  db: LocalDb,
  pulled: readonly Pulled[],
  fromScratch: boolean,
  onApplied: (applied: number, total: number) => void,
) => {
  let changed = 0;
  const kept: Kept[] = [];
  if (fromScratch) {
    for (const { table, rows } of pulled) {
      // The settings are only the cloud's: the phone never changes them.
      if (table === 'settings') {
        changed += (await db.runAsync('DELETE FROM settings', [])).changes;
        continue;
      }
      const result = await dropConfirmed(db, table, rows);
      kept.push(result.kept);
      changed += result.dropped;
    }
  }
  const total = pulled.reduce((sum, { rows }) => sum + rows.length, 0);
  let applied = 0;
  onApplied(applied, total);
  const onRow = () => {
    applied += 1;
    if (applied % SYNC_BATCH_ROWS === 0 || applied === total) onApplied(applied, total);
  };
  for (const { table, rows } of pulled) {
    const keptIds = kept.find((entry) => entry.table === table)?.ids;
    const incoming = rows.filter((row) => !keptIds?.has(String(row.id)));
    // A row left out is still a row read, so the progress reaches its total.
    for (let skipped = incoming.length; skipped < rows.length; skipped += 1) onRow();
    if (table === 'working_hours') await freeHourSlots(db, incoming);
    changed += await applyRows(db, { table, rows: incoming }, onRow);
  }
  if (!fromScratch) return { changed, requeued: 0 };
  const { expired, requeued } = await queueUnsent(db, kept, new Date(), serverNow());
  return { changed: changed + expired, requeued };
};

/** Whether the cloud no longer reaches the last version the phone read: it was put back from a backup.
 * Asked before a push, because the queued rows would take versions from the backup on and hide it
 * (docs: reliability, sync). A phone that never pulled has nothing to compare. Only one version of
 * each table is asked for, so no row's content can stop the push, and the pull reads the rows itself.
 * A reload noted as due but not done yet counts as behind. */
export const cloudFellBehind = async (
  db: LocalDb,
  read: CloudReader,
): Promise<{ ok: true; behind: boolean } | Unread> => {
  const { last, due } = await queueWrite(async () => ({
    last: await readLastVersion(db),
    due: (await readState(db, RELOAD_DUE)) !== null,
  }));
  if (due) return { ok: true, behind: true };
  // Never pulled, or pulled an empty cloud (a new clinic): there is no version it could have fallen below.
  if (last === null || last === 0) return { ok: true, behind: false };
  // Versions are whole numbers: above `last - 1` is `last` or newer, and one such row is enough.
  const answers = await Promise.all(
    PULL_TABLES.map(async (table) => ({ table, answer: await read(table, ['version'], last - 1, 1) })),
  );
  let reached = false;
  for (const { table, answer } of answers) {
    if (!answer.ok) return { ok: false, result: pullFailure(table, answer.failure) };
    if (answer.rows.length > 0) reached = true;
  }
  return { ok: true, behind: !reached };
};

/**
 * Takes the cloud's changes into the local database (docs: reliability, sync): every row with a version
 * above the last one read, less an overlap, because transactions of the cloud may become visible out of
 * the order of their versions. Rows already known are skipped by their version. All tables are read
 * first and written in one transaction, so the phone never holds half of a pull. A cloud that no longer
 * reaches the last version read was put back from a backup (or purged its newest row): all of it is read
 * again, so the rows saved after the copy go up again.
 */
export const pullChanges = async (db: LocalDb, read: CloudReader, options: PullOptions = {}): Promise<PullResult> => {
  const { fromScratch = false, onRows = () => undefined, onApplied = () => undefined } = options;
  const last = fromScratch ? 0 : ((await queueWrite(() => readLastVersion(db))) ?? 0);
  const answer = await readNewer(read, Math.max(0, last - SYNC_PULL_OVERLAP), onRows);
  if (!answer.ok) return answer.result;
  const newest = answer.pulled
    .flatMap(({ rows }) => rows)
    .reduce((highest, row) => Math.max(highest, Number(row.version)), 0);
  if (newest < last) return pullChanges(db, read, { ...options, fromScratch: true });
  let result = { changed: 0, requeued: 0 };
  await queueWrite(() =>
    db.withTransactionAsync(async () => {
      result = await applyPulled(db, answer.pulled, fromScratch, onApplied);
      await writeState(db, LAST_VERSION, String(newest));
      if (fromScratch) await db.runAsync('DELETE FROM sync_state WHERE key = ?', [RELOAD_DUE]);
    }),
  );
  if (result.requeued > 0) {
    reportProblem('The cloud lacked rows of the phone, queued again', `${result.requeued} rows`);
  }
  return { kind: 'done', ...result };
};
