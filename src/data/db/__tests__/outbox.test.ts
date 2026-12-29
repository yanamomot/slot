/// <reference types="node" />
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { demoData } from '@/data/demo';

import { migrate } from '../migrate';
import { nodeDb } from '../nodeDb.testing';
import { waitingOf } from '../../queue';
import { countQueued, EMPTY_DATA, loadAll, saveChanges, wipeAll, type StoredData } from '../repository';
import { MIGRATIONS } from '../schema';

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

type Entry = { table_name: string; row_id: string; seq: number };

const [first, second] = demoData.appointments;
if (!first || !second) throw new Error('The demo day needs at least two visits');

const withVisit = (data: StoredData, visit: typeof first): StoredData => ({
  ...data,
  appointments: data.appointments.map((item) => (item.id === visit.id ? visit : item)),
});

describe('the outbox', () => {
  let db: ReturnType<typeof nodeDb>;
  const entries = () => db.getAllAsync<Entry>('SELECT table_name, row_id, seq FROM outbox ORDER BY rowid', []);

  /** The demo day saved and already sent: an empty queue. */
  const sentDemo = async () => {
    await saveChanges(db, EMPTY, demoData);
    await db.runAsync('DELETE FROM outbox', []);
  };

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
  });
  afterEach(() => db.close());

  it('is made by the migrations, on a new database and on one of the first version', async () => {
    expect(await db.getFirstAsync('PRAGMA user_version', [])).toEqual({ user_version: MIGRATIONS.length });

    const old = nodeDb();
    await old.execAsync(`${MIGRATIONS[0] ?? ''} PRAGMA user_version = 1;`);
    await old.runAsync("INSERT INTO rooms (id, name, color, hidden) VALUES ('room-1', 'УЗІ', 'blue', 0)", []);
    await migrate(old);
    expect(await old.getAllAsync('SELECT * FROM outbox', [])).toEqual([]);
    expect((await loadAll(old)).rooms).toEqual([{ id: 'room-1', name: 'УЗІ', color: 'blue', hidden: false }]);
    old.close();
  });

  it('drops the breaks of the third version and reads the cloud from the start again', async () => {
    const old = nodeDb();
    await old.execAsync(`${MIGRATIONS.slice(0, 3).join('\n')} PRAGMA user_version = 3;`);
    await old.runAsync(
      "INSERT INTO daily_breaks (id, room_id, start, \"end\") VALUES ('b-1', 'room-1', '12:00', '13:00')",
      [],
    );
    await old.runAsync(
      "INSERT INTO outbox (table_name, row_id) VALUES ('daily_breaks', 'b-1'), ('rooms', 'room-1')",
      [],
    );
    await old.runAsync("INSERT INTO sync_state (key, value) VALUES ('last_version', '812')", []);
    await old.runAsync(
      `INSERT INTO appointments (id, patient_id, service_id, room_id, starts_at, duration_min, price_kop, status)
       VALUES ('v-1', 'p-1', 's-1', 'room-1', '2026-12-15T09:00:00+02:00', 30, 0, 'active')`,
      [],
    );
    await migrate(old);
    expect(await old.getAllAsync('SELECT * FROM daily_breaks', [])).toEqual([]);
    expect(await old.getAllAsync('SELECT table_name, row_id FROM outbox', [])).toEqual([
      { table_name: 'rooms', row_id: 'room-1' },
    ]);
    expect(await old.getFirstAsync('SELECT value FROM sync_state WHERE key = ?', ['last_version'])).toEqual({
      value: '0',
    });
    expect(await old.getFirstAsync('SELECT addons FROM appointments', [])).toEqual({ addons: '[]' });
    old.close();
  });

  it('leaves a phone that never read the cloud as one that never did', async () => {
    expect(await db.getAllAsync('SELECT * FROM sync_state', [])).toEqual([]);
  });

  it('gets every row of a first save', async () => {
    await saveChanges(db, EMPTY, demoData);
    const queued = await entries();
    const rows =
      demoData.rooms.length +
      demoData.workingHours.length +
      demoData.dailyBreaks.length +
      demoData.services.length +
      demoData.serviceAddons.length +
      demoData.patients.length +
      demoData.appointments.length +
      demoData.closures.length;
    expect(queued).toHaveLength(rows);
    expect(queued.every(({ seq }) => seq === 1)).toBe(true);
  });

  it('gets only the row a change touched', async () => {
    await sentDemo();
    await saveChanges(db, demoData, withVisit(demoData, { ...first, status: 'cancelled' }));
    expect(await entries()).toEqual([
      { table_name: 'appointments', row_id: first.id, seq: 1 },
      { table_name: 'patients', row_id: first.patientId, seq: 1 },
    ]);
  });

  it('keeps one entry for a row changed again before it was sent', async () => {
    await sentDemo();
    const once = withVisit(demoData, { ...first, attended: true });
    const twice = withVisit(once, { ...first, attended: false });
    const thrice = withVisit(twice, { ...first, attended: null });
    await saveChanges(db, demoData, once);
    await saveChanges(db, once, twice);
    await saveChanges(db, twice, thrice);
    expect(await entries()).toEqual([
      { table_name: 'appointments', row_id: first.id, seq: 3 },
      { table_name: 'patients', row_id: first.patientId, seq: 3 },
    ]);
  });

  it('gets a removed row, which stays in the table marked deleted', async () => {
    await sentDemo();
    const without = { ...demoData, appointments: demoData.appointments.filter(({ id }) => id !== second.id) };
    await saveChanges(db, demoData, without);
    expect(await entries()).toEqual([{ table_name: 'appointments', row_id: second.id, seq: 1 }]);
    expect(await db.getFirstAsync('SELECT deleted FROM appointments WHERE id = ?', [second.id])).toEqual({
      deleted: 1,
    });
    expect(await loadAll(db)).toEqual(without);
  });

  it('gets nothing when the table refuses the change', async () => {
    await sentDemo();
    const broken = withVisit(demoData, { ...first, attended: true, durationMin: 0 });
    await expect(saveChanges(db, demoData, broken)).rejects.toThrow(/CHECK constraint/);
    expect(await entries()).toEqual([]);
    expect(await loadAll(db)).toEqual(demoData);
  });

  it('is wiped with every record after a sign-out, once it is empty', async () => {
    await sentDemo();
    await db.runAsync("INSERT INTO sync_state (key, value) VALUES ('last_version', '42')", []);
    await wipeAll(db);
    expect(await loadAll(db)).toEqual(EMPTY_DATA);
    expect(await db.getAllAsync('SELECT * FROM sync_state', [])).toEqual([]);
  });

  it('keeps every record while a change still waits for the cloud', async () => {
    await saveChanges(db, EMPTY, demoData);
    await expect(wipeAll(db)).rejects.toThrow(/wait for the cloud/);
    expect(await loadAll(db)).toEqual(demoData);
  });

  it('queues the patient with a visit booked for someone already known', async () => {
    await sentDemo();
    const visit = { ...first, id: 'apt-new' };
    await saveChanges(db, demoData, { ...demoData, appointments: [...demoData.appointments, visit] });
    expect(await entries()).toEqual([
      { table_name: 'appointments', row_id: 'apt-new', seq: 1 },
      { table_name: 'patients', row_id: first.patientId, seq: 1 },
    ]);
  });

  it('does not let a refused change count as waiting', async () => {
    await sentDemo();
    await saveChanges(db, demoData, withVisit(demoData, { ...first, attended: true }));
    await db.runAsync("UPDATE outbox SET rejected = '23514' WHERE table_name = 'appointments'", []);
    const queued = await countQueued(db);
    expect(queued).toEqual({ pending: 2, refused: 1 });
    expect(waitingOf(queued)).toBe(1);
    await expect(wipeAll(db)).rejects.toThrow(/1 changes wait for the cloud/);
  });

  it('keeps only the refused rows, still queued, after a sign-out', async () => {
    await sentDemo();
    const visit = { ...first, attended: true };
    await saveChanges(db, demoData, withVisit(demoData, visit));
    await db.runAsync("DELETE FROM outbox WHERE table_name = 'patients'", []);
    await db.runAsync("UPDATE outbox SET rejected = '23514'", []);

    await wipeAll(db);

    expect(await loadAll(db)).toEqual({ ...EMPTY_DATA, appointments: [visit] });
    expect(await entries()).toEqual([{ table_name: 'appointments', row_id: first.id, seq: 1 }]);
  });
});

describe('the wipe on a database file', () => {
  it('leaves no wiped record in the write-ahead log', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'slot-wipe-'));
    const path = join(dir, 'slot.db');
    const db = nodeDb(path);
    try {
      await db.execAsync('PRAGMA journal_mode = WAL');
      await migrate(db);
      await saveChanges(db, EMPTY_DATA, demoData);
      await db.runAsync('DELETE FROM outbox', []);
      expect(statSync(`${path}-wal`).size).toBeGreaterThan(0);

      await wipeAll(db);

      expect(statSync(`${path}-wal`).size).toBe(0);
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('clears the screens once the records are deleted, even when the compaction then fails', async () => {
    const db = nodeDb();
    try {
      await migrate(db);
      await saveChanges(db, EMPTY_DATA, demoData);
      await db.runAsync('DELETE FROM outbox', []);
      const exec = db.execAsync.bind(db);
      const failing: typeof db = Object.assign(Object.create(db), {
        execAsync: (sql: string) => (sql === 'VACUUM' ? Promise.reject(new Error('disk full')) : exec(sql)),
      });
      let cleared = false;

      await expect(
        wipeAll(failing, () => {
          cleared = true;
        }),
      ).rejects.toThrow('disk full');

      // The deletion had committed when the screens were cleared: nothing shown is still in the database.
      expect(cleared).toBe(true);
      expect((await loadAll(db)).appointments).toEqual([]);
    } finally {
      db.close();
    }
  });
});
