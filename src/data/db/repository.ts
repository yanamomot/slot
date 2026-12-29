import type { SQLiteBindValue } from 'expo-sqlite';

import { waitingOf, type QueuedCount } from '../queue';
import type { ClinicState, Patient } from '../types';
import { diffById } from './diff';
import type { LocalDb } from './local';
import {
  appointmentOf,
  appointmentRow,
  closureOf,
  closureRow,
  dailyBreakOf,
  dailyBreakRow,
  patientOf,
  patientRow,
  roomOf,
  roomRow,
  serviceAddonOf,
  serviceAddonRow,
  serviceOf,
  serviceRow,
  workingHoursOf,
  workingHoursRow,
  type AppointmentRow,
  type ClosureRow,
  type DailyBreakRow,
  type PatientRow,
  type RoomRow,
  type ServiceAddonRow,
  type ServiceRow,
  type WorkingHoursRow,
} from './rows';

/** Everything the screens read, as the database keeps it. */
export type StoredData = ClinicState & { patients: readonly Patient[] };

/** No records at all: a phone just signed out, or a new one before the cloud restores it. */
export const EMPTY_DATA: StoredData = {
  rooms: [],
  workingHours: [],
  dailyBreaks: [],
  closures: [],
  services: [],
  serviceAddons: [],
  patients: [],
  appointments: [],
};

export type Table =
  'rooms' | 'working_hours' | 'daily_breaks' | 'services' | 'service_addons' | 'patients' | 'appointments' | 'closures';

type RowOf = {
  rooms: RoomRow;
  working_hours: WorkingHoursRow;
  daily_breaks: DailyBreakRow;
  services: ServiceRow;
  service_addons: ServiceAddonRow;
  patients: PatientRow;
  appointments: AppointmentRow;
  closures: ClosureRow;
};

/** A row as SQLite binds it: every value is text, a number or null. */
type BindRow = Record<string, SQLiteBindValue>;

/** Every table of the records, parents before children, so the cloud's foreign keys find what a row
 * points to. */
export const TABLES: readonly Table[] = [
  'rooms',
  'working_hours',
  'daily_breaks',
  'services',
  'service_addons',
  'patients',
  'appointments',
  'closures',
];

// The columns the app writes, per table; the sync fields are left to their defaults and the server.
export const COLUMNS = {
  rooms: ['id', 'name', 'color', 'hidden'],
  working_hours: ['id', 'room_id', 'weekday', 'start', 'end'],
  daily_breaks: ['id', 'room_id', 'weekday', 'start', 'end'],
  services: ['id', 'room_id', 'name', 'duration_min', 'price_kop', 'hidden'],
  service_addons: ['id', 'service_id', 'name', 'duration_min', 'price_kop', 'hidden'],
  patients: ['id', 'name', 'phone_e164'],
  appointments: [
    'id',
    'patient_id',
    'service_id',
    'room_id',
    'starts_at',
    'duration_min',
    'price_kop',
    'addons',
    'status',
    'attended',
    'reminder',
    'reminder_at',
  ],
  closures: ['id', 'room_id', 'date_from', 'date_to', 'start', 'end'],
} as const satisfies { [T in Table]: readonly (keyof RowOf[T] & string)[] };

const quoted = (column: string) => `"${column}"`;

const readAll = <T extends Table>(db: LocalDb, table: T) =>
  db.getAllAsync<RowOf[T]>(
    // In the order the rows were first written, as the screens kept them before a restart.
    `SELECT ${COLUMNS[table].map(quoted).join(', ')} FROM ${table} WHERE deleted = 0 ORDER BY rowid`,
    [],
  );

export const loadAll = async (db: LocalDb): Promise<StoredData> => {
  const [rooms, workingHours, dailyBreaks, services, serviceAddons, patients, appointments, closures] =
    await Promise.all([
      readAll(db, 'rooms'),
      readAll(db, 'working_hours'),
      readAll(db, 'daily_breaks'),
      readAll(db, 'services'),
      readAll(db, 'service_addons'),
      readAll(db, 'patients'),
      readAll(db, 'appointments'),
      readAll(db, 'closures'),
    ]);
  return {
    rooms: rooms.map(roomOf),
    workingHours: workingHours.map(workingHoursOf),
    dailyBreaks: dailyBreaks.map(dailyBreakOf),
    services: services.map(serviceOf),
    serviceAddons: serviceAddons.map(serviceAddonOf),
    patients: patients.map(patientOf),
    appointments: appointments.map(appointmentOf),
    closures: closures.map(closureOf),
  };
};

/** SQL that is true while the row `rowId` of `table` waits in the outbox; `rowId` is an SQL expression,
 * the table's own `id` column unless given. */
export const queued = (table: string, rowId = `${table}.id`) =>
  `EXISTS (SELECT 1 FROM outbox WHERE table_name = '${table}' AND row_id = ${rowId})`;

/** SQL that is true while the row is not in the outbox: the cloud has it, so the phone may drop or overwrite it. */
export const unqueued = (table: string, rowId?: string) => `NOT ${queued(table, rowId)}`;

/** Puts a row the database holds into the outbox; one the database no longer has is not queued. */
export const queueRow = (db: LocalDb, table: Table, id: string) =>
  db.runAsync(
    // A row changed again may now be fine for the cloud: its refusal is forgotten.
    `INSERT INTO outbox (table_name, row_id) SELECT ?, id FROM ${table} WHERE id = ?
     ON CONFLICT DO UPDATE SET seq = seq + 1, rejected = NULL`,
    [table, id],
  );

/** Writes one table's changes: removed rows marked deleted so the removal can reach the cloud, then
 * new and changed rows as upserts (a row taken back by "Відмінити" comes back to life). Removals go
 * first: a row brought back may take the place of a removed one in a unique index (a room's weekday).
 * Every row touched goes into the outbox for the cloud. */
const writeTable = async (
  db: LocalDb,
  table: Table,
  upserts: readonly { id: string; row: BindRow }[],
  removedIds: readonly string[],
) => {
  for (const id of removedIds) {
    await db.runAsync(`UPDATE ${table} SET deleted = 1 WHERE id = ?`, [id]);
  }
  const columns = COLUMNS[table];
  const names = columns.map(quoted).join(', ');
  const slots = columns.map(() => '?').join(', ');
  const updates = columns
    .filter((column) => column !== 'id')
    .map((column) => `${quoted(column)} = excluded.${quoted(column)}`)
    .join(', ');
  const upsert = `INSERT INTO ${table} (${names}) VALUES (${slots}) ON CONFLICT (id) DO UPDATE SET ${updates}, deleted = 0`;
  for (const { id, row } of upserts) {
    const values = columns.map((column) => {
      const value = row[column];
      // A column left unbound would be written as NULL over what the row holds.
      if (value === undefined) throw new Error(`No ${column} for row ${id} of ${table}`);
      return value;
    });
    await db.runAsync(upsert, values);
  }
  for (const id of [...removedIds, ...upserts.map((upserted) => upserted.id)]) {
    await queueRow(db, table, id);
  }
};

const changesOf = <Item extends { id: string }, Row>(
  before: readonly Item[],
  after: readonly Item[],
  toRow: (item: Item) => Row,
) => {
  const { upserts, removedIds } = diffById(before, after);
  return { upserts: upserts.map((item) => ({ id: item.id, row: toRow(item) })), removedIds };
};

// Every write goes through one queue, one at a time, so a later change never lands before an earlier
// one, and a fresh load waits for the writes still on their way.
let writes: Promise<void> = Promise.resolve();

/** Queues a write; the returned promise tells how this one went. The queue itself goes on after a
 * failure: the caller handles it, and the next write must not wait on it forever. */
export const queueWrite = <T>(write: () => Promise<T>): Promise<T> => {
  const run = writes.then(write);
  writes = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
};

/** Resolves once every write queued so far is over. */
export const writesSettled = (): Promise<void> => writes;

/** Saves the difference between two states, and puts every row it touched into the outbox, with the
 * patient of every visit written, in one transaction: all of it or nothing (docs: reliability, K3). The
 * transaction is not exclusive (an exclusive one opens a new connection, which would not have the key),
 * so only the write queue of the data provider may use the connection while it runs. */
export const saveChanges = (db: LocalDb, before: StoredData, after: StoredData) =>
  db.withTransactionAsync(async () => {
    const write = async <T extends Table, Item extends { id: string }>(
      table: T,
      pick: (data: StoredData) => readonly Item[],
      toRow: (item: Item) => RowOf[T],
    ) => {
      const { upserts, removedIds } = changesOf(pick(before), pick(after), toRow);
      await writeTable(db, table, upserts, removedIds);
      return upserts;
    };
    await write('rooms', (data) => data.rooms, roomRow);
    await write('working_hours', (data) => data.workingHours, workingHoursRow);
    await write('daily_breaks', (data) => data.dailyBreaks, dailyBreakRow);
    await write('services', (data) => data.services, serviceRow);
    await write('service_addons', (data) => data.serviceAddons, serviceAddonRow);
    const patients = await write('patients', (data) => data.patients, patientRow);
    const visits = await write('appointments', (data) => data.appointments, appointmentRow);
    // The cloud deletes for good a patient with no visit left in the window, which the phone never hears
    // of, and refuses a visit of a patient it does not have: the patient goes along (and is sent first).
    const queued = new Set(patients.map(({ id }) => id));
    for (const patientId of new Set(visits.map(({ row }) => row.patient_id))) {
      if (!queued.has(patientId)) await queueRow(db, 'patients', patientId);
    }
    await write('closures', (data) => data.closures, closureRow);
  });

/** Dev only: queues every row of every table, so an emptied test cloud gets the whole demo day again
 * (supabase/scripts/reset-test-to-demo.sql). */
export const queueEverything = (db: LocalDb) =>
  db.withTransactionAsync(async () => {
    for (const table of TABLES) {
      await db.runAsync(
        // `WHERE true` tells SQLite the ON CONFLICT belongs to the INSERT, not to the SELECT.
        `INSERT INTO outbox (table_name, row_id) SELECT ?, id FROM ${table} WHERE true
         ON CONFLICT DO UPDATE SET seq = seq + 1, rejected = NULL`,
        [table],
      );
    }
  });

export const countQueued = async (db: LocalDb): Promise<QueuedCount> => {
  const row = await db.getFirstAsync<QueuedCount>(
    'SELECT count(*) AS pending, count(rejected) AS refused FROM outbox',
    [],
  );
  if (!row) throw new Error('Could not count the outbox');
  return row;
};

/** A change the cloud refused, as the report to Yana names it: no names or numbers of patients, only
 * where it is and the database's error code (docs: code, the error log). */
export type RefusedChange = { table: string; rowId: string; code: string };

export const refusedChanges = async (db: LocalDb): Promise<RefusedChange[]> => {
  const rows = await db.getAllAsync<{ table_name: string; row_id: string; rejected: string }>(
    'SELECT table_name, row_id, rejected FROM outbox WHERE rejected IS NOT NULL ORDER BY rowid',
    [],
  );
  // The message may quote the row; only the code before it goes into the report.
  return rows.map(({ table_name: table, row_id: rowId, rejected }) => ({
    table,
    rowId,
    code: rejected.split(':')[0] ?? '',
  }));
};

/** Takes the records off the phone after a sign-out (docs: behavior, reliability): the cloud keeps
 * them, and the next sign-in restores them. Refuses while changes wait for the cloud. A row the cloud
 * refused stays, still queued, because only the phone has it. VACUUM drops the freed pages, so the file
 * keeps no trace of the rest, and the checkpoint empties the write-ahead log, which still holds them.
 * `afterDelete` runs once the deletion committed, before the compaction: a failed VACUUM then still
 * leaves the screens without the records that are gone from the database. */
export const wipeAll = async (db: LocalDb, afterDelete: () => void = () => undefined) => {
  await db.withTransactionAsync(async () => {
    const waiting = waitingOf(await countQueued(db));
    if (waiting > 0) throw new Error(`Not wiping: ${waiting} changes wait for the cloud`);
    for (const table of TABLES) {
      await db.runAsync(`DELETE FROM ${table} WHERE ${unqueued(table)}`, []);
    }
    for (const table of ['settings', 'app_users', 'sync_state']) {
      await db.runAsync(`DELETE FROM ${table}`, []);
    }
  });
  afterDelete();
  await db.execAsync('VACUUM');
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
};
