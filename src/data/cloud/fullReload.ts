import type { LocalDb } from '../db/local';
import { deleteExpired, goneFromCloud, provenNow } from '../db/retention';
import { queued, queueRow, type Table } from '../db/repository';
import type { LocalRow } from './pull';

// A full reload puts the cloud's records in place of the phone's, but never takes a row only the phone
// has: a cloud put back from a backup lacks what was saved after the copy, or holds it older.

/** The phone's rows of a table that the pulled rows must not replace. */
export type Kept = {
  table: Table;
  /** Every one of them: queued already, or in `unsent`. */
  ids: ReadonlySet<string>;
  /** Those the cloud lacks or holds older: they go up again. */
  unsent: readonly string[];
};

type LocalVersion = { id: string; version: number | null; queued: number };

/** Takes off the phone the rows the cloud sends at the same or a newer version, and gives the rest. */
export const dropConfirmed = async (db: LocalDb, table: Table, rows: readonly LocalRow[]) => {
  const cloud = new Map(rows.map((row) => [String(row.id), Number(row.version)]));
  const local = await db.getAllAsync<LocalVersion>(`SELECT id, version, ${queued(table)} AS queued FROM ${table}`, []);
  const ids = new Set<string>();
  const unsent: string[] = [];
  let dropped = 0;
  for (const { id, version, queued } of local) {
    const cloudVersion = cloud.get(id);
    if (!queued && cloudVersion !== undefined && cloudVersion >= (version ?? 0)) {
      dropped += (await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, [id])).changes;
      continue;
    }
    ids.add(id);
    if (!queued) unsent.push(id);
  }
  return { kept: { table, ids, unsent }, dropped };
};

/** A room has one row of hours for a weekday: where the cloud has another one than the phone's row, the
 * cloud's takes the slot on every pull, the phone's row and its queue entry go. The cloud refuses the
 * phone's anyway, as it holds the slot, and a pull that kept it would fail on the slot every time,
 * stopping every later pull and the sign-out. An incoming row the phone has queued is not written (the
 * phone's change is newer, docs: reliability, K4), so it takes no slot: she may have removed that day
 * and set it again while the pull was on its way. */
export const freeHourSlots = async (db: LocalDb, rows: readonly LocalRow[]) => {
  for (const row of rows) {
    if (row.deleted !== 0) continue;
    const waiting = await db.getFirstAsync<{ waiting: number }>(`SELECT ${queued('working_hours', '?')} AS waiting`, [
      row.id ?? null,
    ]);
    if (waiting?.waiting) continue;
    const taken = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM working_hours WHERE room_id = ? AND weekday = ? AND deleted = 0 AND id <> ?',
      [row.room_id ?? null, row.weekday ?? null, row.id ?? null],
    );
    for (const { id } of taken) {
      await db.runAsync('DELETE FROM working_hours WHERE id = ?', [id]);
      await db.runAsync("DELETE FROM outbox WHERE table_name = 'working_hours' AND row_id = ?", [id]);
    }
  }
};

/**
 * Queues the rows the cloud did not confirm, after the cloud's rows are written. The cloud deletes for
 * good what left the sliding window, so such a row is not sent back: it is deleted here when the server's
 * stamps prove it old, and only stays unqueued when the server's time says the cloud took it. That time
 * is the one the cloud has just given (`serverAt`), or else the phone's clock no later than the newest
 * stamp: a clock ahead alone must not leave new rows unsent, which a sign-out would then delete.
 */
export const queueUnsent = async (db: LocalDb, kept: readonly Kept[], now: Date, serverAt: number | null) => {
  const expired = (await deleteExpired(db, now)) ?? 0;
  const cloudNow = serverAt === null ? await provenNow(db, now) : new Date(serverAt);
  let requeued = 0;
  for (const { table, unsent } of kept) {
    for (const id of unsent) {
      if (await goneFromCloud(db, table, id, cloudNow)) continue;
      requeued += (await queueRow(db, table, id)).changes;
    }
  }
  return { expired, requeued };
};
