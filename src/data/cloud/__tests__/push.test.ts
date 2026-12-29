import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { SYNC_BATCH_ROWS } from '@/config';
import { demoData } from '@/data/demo';
import { demoId } from '@/data/demoIds';

import { migrate } from '../../db/migrate';
import { nodeDb } from '../../db/nodeDb.testing';
import { saveChanges, type StoredData, type Table } from '../../db/repository';
import { pushOutbox, type CloudFailure, type CloudRow, type CloudWriter } from '../push';

const EMPTY: StoredData = {
  rooms: [],
  workingHours: [],
  dailyBreaks: [],
  closures: [],
  serviceAddons: [],
  services: [],
  patients: [],
  appointments: [],
};

const ROWS = Object.values(demoData).reduce((count, list) => count + list.length, 0);

/** A cloud in memory: keeps what it took, stamps it like the server's trigger, and can be told to fail. */
const fakeCloud = () => {
  let version = 0;
  const calls: { table: Table; rows: CloudRow[] }[] = [];
  const stored = new Map<string, CloudRow>();
  let refuse: (row: CloudRow) => boolean = () => false;
  let down: CloudFailure['kind'] | null = null;
  let during: (() => Promise<void>) | null = null;

  const send: CloudWriter = async (table, rows) => {
    calls.push({ table, rows });
    if (during) {
      const run = during;
      during = null;
      await run();
    }
    if (down) return { ok: false, failure: { kind: down, message: down } };
    if (rows.some(refuse)) return { ok: false, failure: { kind: 'rejected', message: '23514: check violation' } };
    return {
      ok: true,
      stamps: rows.map((row) => {
        stored.set(String(row.id), row);
        version += 1;
        return { id: String(row.id), version, updatedAt: '2026-12-25T10:00:00Z' };
      }),
    };
  };
  return {
    send,
    calls,
    stored,
    refuseWhen: (rule: (row: CloudRow) => boolean) => {
      refuse = rule;
    },
    goDown: (kind: CloudFailure['kind'] | null) => {
      down = kind;
    },
    /** Runs once inside the next send, as a change made while the request is on its way. */
    whileSending: (task: () => Promise<void>) => {
      during = task;
    },
  };
};

const [first] = demoData.appointments;
if (!first) throw new Error('The demo day needs a visit');

describe('pushOutbox', () => {
  let db: ReturnType<typeof nodeDb>;
  let cloud: ReturnType<typeof fakeCloud>;
  const queued = () =>
    db.getAllAsync<{ table_name: string; row_id: string; seq: number; rejected: string | null }>(
      'SELECT table_name, row_id, seq, rejected FROM outbox ORDER BY rowid',
      [],
    );

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
    await saveChanges(db, EMPTY, demoData);
    cloud = fakeCloud();
  });
  afterEach(() => db.close());

  it('sends the whole queue, parents first, and keeps the stamps of the cloud', async () => {
    expect(await pushOutbox(db, cloud.send)).toEqual({ kind: 'done', sent: ROWS, rejected: 0 });
    expect(await queued()).toEqual([]);
    expect(cloud.calls.map(({ table }) => table)).toEqual([
      'rooms',
      'working_hours',
      'daily_breaks',
      'services',
      'service_addons',
      'patients',
      'appointments',
    ]);
    expect(await db.getFirstAsync('SELECT version, updated_at FROM rooms WHERE id = ?', [demoId('room-endo')])).toEqual(
      {
        version: 1,
        updated_at: '2026-12-25T10:00:00Z',
      },
    );
  });

  it('sends booleans as booleans and the row as it is now', async () => {
    await pushOutbox(db, cloud.send);
    expect(cloud.stored.get(demoId('room-endo'))).toEqual({
      id: demoId('room-endo'),
      name: 'Ендоскопія',
      color: 'blue',
      hidden: false,
      created_at: expect.any(String),
      deleted: false,
    });
    expect(cloud.stored.get(first.id)).toMatchObject({ attended: first.attended, deleted: false, addons: [] });
  });

  it('sends the add-ons of a visit as a list', async () => {
    const addons = [{ id: 'a1', name: 'Біопсія', minutes: 10, priceKop: 50_000 }];
    await saveChanges(db, demoData, {
      ...demoData,
      appointments: demoData.appointments.map((item) => (item.id === first.id ? { ...item, addons } : item)),
    });
    await pushOutbox(db, cloud.send);
    expect(cloud.stored.get(first.id)).toMatchObject({ addons });
  });

  it('sends a removal as the row marked deleted', async () => {
    await pushOutbox(db, cloud.send);
    await saveChanges(db, demoData, { ...demoData, appointments: demoData.appointments.slice(1) });
    expect(await pushOutbox(db, cloud.send)).toEqual({ kind: 'done', sent: 1, rejected: 0 });
    expect(cloud.stored.get(first.id)).toMatchObject({ id: first.id, deleted: true });
  });

  it('splits a long queue into batches', async () => {
    const many = Array.from({ length: SYNC_BATCH_ROWS + 1 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      name: `Пацієнт ${index}`,
      phoneE164: '+380990000000',
    }));
    await saveChanges(db, demoData, { ...demoData, patients: [...demoData.patients, ...many] });
    await pushOutbox(db, cloud.send);
    const patientCalls = cloud.calls.filter(({ table }) => table === 'patients').map(({ rows }) => rows.length);
    expect(patientCalls).toEqual([SYNC_BATCH_ROWS, demoData.patients.length + 1]);
    expect(await queued()).toEqual([]);
  });

  it('sets a refused row apart and sends the rest', async () => {
    cloud.refuseWhen((row) => row.id === first.id);
    expect(await pushOutbox(db, cloud.send)).toEqual({ kind: 'done', sent: ROWS - 1, rejected: 1 });
    expect(await queued()).toEqual([
      { table_name: 'appointments', row_id: first.id, seq: 1, rejected: '23514: check violation' },
    ]);

    // Tried again on its own next time; once the row changes, its refusal is forgotten.
    cloud.refuseWhen(() => false);
    await saveChanges(db, demoData, {
      ...demoData,
      appointments: demoData.appointments.map((item) => (item.id === first.id ? { ...item, attended: true } : item)),
    });
    expect(await queued()).toEqual([
      { table_name: 'appointments', row_id: first.id, seq: 2, rejected: null },
      { table_name: 'patients', row_id: first.patientId, seq: 1, rejected: null },
    ]);
    // The visit and its patient.
    expect(await pushOutbox(db, cloud.send)).toEqual({ kind: 'done', sent: 2, rejected: 0 });
    expect(await queued()).toEqual([]);
  });

  it('sends the patient of a visit first, so a patient the cloud purged is there again', async () => {
    await pushOutbox(db, cloud.send);
    cloud.stored.delete(first.patientId);
    const visit = { ...first, id: '00000000-0000-4000-8000-00000000000a', attended: null };
    await saveChanges(db, demoData, { ...demoData, appointments: [...demoData.appointments, visit] });
    cloud.calls.length = 0;
    await pushOutbox(db, cloud.send);
    expect(cloud.calls.map(({ table }) => table)).toEqual(['patients', 'appointments']);
    expect(cloud.stored.has(first.patientId)).toBe(true);
  });

  it.each(['offline', 'signedOut', 'cloudDown'] as const)('keeps the whole queue when %s', async (kind) => {
    cloud.goDown(kind);
    expect(await pushOutbox(db, cloud.send)).toEqual({ kind });
    expect(await queued()).toHaveLength(ROWS);
  });

  it('stops at the first row sent alone that fails for another reason than the row', async () => {
    let requests = 0;
    const send: CloudWriter = async () => {
      requests += 1;
      const kind = requests === 1 ? 'rejected' : 'offline';
      return { ok: false, failure: { kind, message: kind } };
    };
    expect(await pushOutbox(db, send)).toEqual({ kind: 'offline' });
    // The batch of rooms, then its first room alone.
    expect(requests).toBe(2);
    expect(await queued()).toHaveLength(ROWS);
    expect((await queued()).filter(({ rejected }) => rejected !== null)).toEqual([]);
  });

  it('says why it stopped when a row refused before cannot be sent again', async () => {
    cloud.refuseWhen((row) => row.id === first.id);
    await pushOutbox(db, cloud.send);
    cloud.goDown('offline');
    expect(await pushOutbox(db, cloud.send)).toEqual({ kind: 'offline' });
    expect(await queued()).toHaveLength(1);
  });

  it('fails on a queued row the database does not have, and keeps the queue', async () => {
    await db.runAsync('INSERT INTO outbox (table_name, row_id) VALUES (?, ?)', [
      'rooms',
      '00000000-0000-4000-8000-0000000000ff',
    ]);
    await expect(pushOutbox(db, cloud.send)).rejects.toMatchObject({ code: 'queued-row-missing' });
    expect(cloud.calls).toEqual([]);
    expect(await queued()).toHaveLength(ROWS + 1);
  });

  it('keeps the whole batch queued when the cloud stamps a row that was not sent', async () => {
    const send: CloudWriter = async (_table, rows) => ({
      ok: true,
      stamps: [...rows.map((row) => String(row.id)), '00000000-0000-4000-8000-0000000000ff'].map((id, index) => ({
        id,
        version: index + 1,
        updatedAt: '2026-12-25T10:00:00Z',
      })),
    });
    await expect(pushOutbox(db, send)).rejects.toMatchObject({ code: 'cloud-answer-unexpected' });
    expect(await queued()).toHaveLength(ROWS);
    expect(await db.getFirstAsync('SELECT version FROM rooms WHERE id = ?', [demoId('room-endo')])).toEqual({
      version: null,
    });
  });

  it('fails on a queued visit whose add-ons are not a list, without sending it', async () => {
    await db.runAsync("UPDATE appointments SET addons = X'5B5D' WHERE id = ?", [first.id]);
    await expect(pushOutbox(db, cloud.send)).rejects.toMatchObject({ code: 'bad-local-row' });
    expect(cloud.calls.filter(({ table }) => table === 'appointments')).toEqual([]);
  });

  it('keeps a row queued when it changed while it was being sent', async () => {
    cloud.whileSending(() =>
      saveChanges(db, demoData, {
        ...demoData,
        rooms: demoData.rooms.map((room) => (room.id === demoId('room-endo') ? { ...room, name: 'Ендо' } : room)),
      }),
    );
    await pushOutbox(db, cloud.send);
    expect(await queued()).toEqual([{ table_name: 'rooms', row_id: demoId('room-endo'), seq: 2, rejected: null }]);
  });

  it('drops a row whose id is not a UUID instead of failing', async () => {
    const old = { id: 'room-old', name: 'Старий', color: 'teal' as const, hidden: false };
    await saveChanges(db, demoData, { ...demoData, rooms: [...demoData.rooms, old] });
    expect(await pushOutbox(db, cloud.send)).toEqual({ kind: 'done', sent: ROWS, rejected: 0 });
    expect(cloud.stored.has('room-old')).toBe(false);
    expect(await queued()).toEqual([]);
  });
});
