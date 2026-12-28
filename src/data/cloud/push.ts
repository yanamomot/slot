import { SYNC_BATCH_ROWS } from '@/config';
import { reportProblem } from '@/features/crashes/reportProblem';

import { parseAddonPicks } from '../addons';
import { AppError } from '../appError';
import type { AddonPick } from '../types';
import type { LocalDb } from '../db/local';
import { COLUMNS, queueWrite, TABLES, type Table } from '../db/repository';
import { codeOf } from './failure';

/** A row as the cloud takes it: the columns of the phone, booleans as booleans, a visit's add-ons as a
 * list for its jsonb column. */
export type CloudRow = Record<string, string | number | boolean | null | AddonPick[]>;

/** What the cloud set on a row it took (docs: data, the server's trigger). */
export type Stamp = { id: string; version: number; updatedAt: string };

/** Why a send did not go through: no internet, the sign-in is over, the cloud is down or paused, or the
 * cloud refused the rows themselves. */
export type CloudFailure = { kind: 'offline' | 'signedOut' | 'cloudDown' | 'rejected'; message: string };

/** Upserts rows of one table by id and answers with the stamps the cloud gave them. */
export type CloudWriter = (
  table: Table,
  rows: CloudRow[],
) => Promise<{ ok: true; stamps: Stamp[] } | { ok: false; failure: CloudFailure }>;

/** How a push ended. `done`: everything is in the cloud but the rows it refused, which stay queued. */
export type PushResult =
  { kind: 'done'; sent: number; rejected: number } | { kind: Exclude<CloudFailure['kind'], 'rejected'> };

const BOOLEANS: { [T in Table]: readonly string[] } = {
  rooms: ['hidden'],
  working_hours: [],
  daily_breaks: [],
  services: ['hidden'],
  service_addons: ['hidden'],
  patients: [],
  appointments: ['attended'],
  closures: [],
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LocalValue = string | number | null;
type Queued = { rowId: string; seq: number; rejected: string | null; row: Record<string, LocalValue> | null };

const toCloud = (table: Table, row: Record<string, LocalValue>): CloudRow => {
  const cloud: CloudRow = {};
  for (const column of [...COLUMNS[table], 'created_at', 'deleted']) {
    const value = row[column] ?? null;
    if (table === 'appointments' && column === 'addons') {
      if (typeof value !== 'string')
        throw new AppError('bad-local-row', `Queued appointments ${String(row.id)} has no add-ons list`);
      cloud[column] = parseAddonPicks(value);
      continue;
    }
    cloud[column] = (column === 'deleted' || BOOLEANS[table].includes(column)) && value !== null ? value === 1 : value;
  }
  return cloud;
};

/** The queued rows of a table as they are now, read in one go so each `seq` matches its row. */
const readQueued = (db: LocalDb, table: Table) =>
  queueWrite(async (): Promise<Queued[]> => {
    const entries = await db.getAllAsync<{ row_id: string; seq: number; rejected: string | null }>(
      'SELECT row_id, seq, rejected FROM outbox WHERE table_name = ? ORDER BY rowid',
      [table],
    );
    const queued: Queued[] = [];
    for (const { row_id: rowId, seq, rejected } of entries) {
      const row = await db.getFirstAsync<Record<string, LocalValue>>(`SELECT * FROM ${table} WHERE id = ?`, [rowId]);
      queued.push({ rowId, seq, rejected, row });
    }
    return queued;
  });

/** Takes sent rows off the queue, unless they changed while on their way, and keeps the cloud's stamps. */
const settle = (db: LocalDb, table: Table, sent: readonly Queued[], stamps: readonly Stamp[]) =>
  queueWrite(() =>
    db.withTransactionAsync(async () => {
      const seqOf = new Map(sent.map(({ rowId, seq }) => [rowId, seq]));
      for (const { id, version, updatedAt } of stamps) {
        const seq = seqOf.get(id);
        if (seq === undefined)
          throw new AppError('cloud-answer-unexpected', `The cloud answered for ${table} ${id}, which was not sent`);
        await db.runAsync(`UPDATE ${table} SET version = ?, updated_at = ? WHERE id = ?`, [version, updatedAt, id]);
        await db.runAsync('DELETE FROM outbox WHERE table_name = ? AND row_id = ? AND seq = ?', [table, id, seq]);
      }
    }),
  );

const drop = (db: LocalDb, table: Table, { rowId, seq }: Queued) =>
  queueWrite(() =>
    db.runAsync('DELETE FROM outbox WHERE table_name = ? AND row_id = ? AND seq = ?', [table, rowId, seq]),
  );

const markRejected = (db: LocalDb, table: Table, { rowId, seq }: Queued, message: string) =>
  queueWrite(() =>
    db.runAsync('UPDATE outbox SET rejected = ? WHERE table_name = ? AND row_id = ? AND seq = ?', [
      message,
      table,
      rowId,
      seq,
    ]),
  );

const chunks = <T>(items: readonly T[], size: number): T[][] => {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
};

/**
 * Sends the outbox to the cloud, table by table (docs: reliability, K2 and K3). A batch the cloud refuses
 * is sent again row by row, so one bad row is set apart and the rest still goes; a row refused before
 * is tried again on its own each time. Stops at the first failure that is not about the rows (no
 * internet, sign-in over, cloud down): what is left waits for the next push.
 */
export const pushOutbox = async (db: LocalDb, send: CloudWriter): Promise<PushResult> => {
  let sent = 0;
  let rejected = 0;

  const sendAlone = async (table: Table, item: Queued, row: CloudRow) => {
    const answer = await send(table, [row]);
    if (answer.ok) {
      await settle(db, table, [item], answer.stamps);
      sent += 1;
      return null;
    }
    if (answer.failure.kind !== 'rejected') return answer.failure.kind;
    reportProblem('The cloud refused a row, it stays queued', `${table}, ${codeOf(answer.failure.message)}`);
    await markRejected(db, table, item, answer.failure.message);
    rejected += 1;
    return null;
  };

  for (const table of TABLES) {
    const ready: { item: Queued; row: CloudRow }[] = [];
    const refusedBefore: { item: Queued; row: CloudRow }[] = [];
    for (const item of await readQueued(db, table)) {
      if (!item.row)
        throw new AppError('queued-row-missing', `Queued ${table} ${item.rowId} is not in the local database`);
      // Rows of an old demo day had readable ids, which the cloud cannot hold (docs: stack, stage 4).
      if (!UUID.test(item.rowId)) {
        console.warn(`Not sending ${table} ${item.rowId}: its id is not a UUID`);
        await drop(db, table, item);
        continue;
      }
      (item.rejected === null ? ready : refusedBefore).push({ item, row: toCloud(table, item.row) });
    }

    for (const batch of chunks(ready, SYNC_BATCH_ROWS)) {
      const answer = await send(
        table,
        batch.map(({ row }) => row),
      );
      if (answer.ok) {
        await settle(
          db,
          table,
          batch.map(({ item }) => item),
          answer.stamps,
        );
        sent += answer.stamps.length;
        continue;
      }
      if (answer.failure.kind !== 'rejected') return { kind: answer.failure.kind };
      for (const { item, row } of batch) {
        const stop = await sendAlone(table, item, row);
        if (stop) return { kind: stop };
      }
    }
    for (const { item, row } of refusedBefore) {
      const stop = await sendAlone(table, item, row);
      if (stop) return { kind: stop };
    }
  }
  return { kind: 'done', sent, rejected };
};
