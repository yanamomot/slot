import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { demoData } from '@/data/demo';

import { migrate } from '../migrate';
import { nodeDb } from '../nodeDb.testing';
import { EMPTY_DATA, loadAll, saveChanges, wipeAll, type StoredData } from '../repository';
import { MIGRATIONS } from '../schema';

const EMPTY: StoredData = {
  rooms: [],
  workingHours: [],
  dailyBreaks: [],
  closures: [],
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

  it('gets every row of a first save', async () => {
    await saveChanges(db, EMPTY, demoData);
    const queued = await entries();
    const rows =
      demoData.rooms.length +
      demoData.workingHours.length +
      demoData.dailyBreaks.length +
      demoData.services.length +
      demoData.patients.length +
      demoData.appointments.length +
      demoData.closures.length;
    expect(queued).toHaveLength(rows);
    expect(queued.every(({ seq }) => seq === 1)).toBe(true);
  });

  it('gets only the row a change touched', async () => {
    await sentDemo();
    await saveChanges(db, demoData, withVisit(demoData, { ...first, status: 'cancelled' }));
    expect(await entries()).toEqual([{ table_name: 'appointments', row_id: first.id, seq: 1 }]);
  });

  it('keeps one entry for a row changed again before it was sent', async () => {
    await sentDemo();
    const once = withVisit(demoData, { ...first, attended: true });
    const twice = withVisit(once, { ...first, attended: false });
    const thrice = withVisit(twice, { ...first, attended: null });
    await saveChanges(db, demoData, once);
    await saveChanges(db, once, twice);
    await saveChanges(db, twice, thrice);
    expect(await entries()).toEqual([{ table_name: 'appointments', row_id: first.id, seq: 3 }]);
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
});
