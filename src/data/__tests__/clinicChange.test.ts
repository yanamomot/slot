import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { migrate } from '../db/migrate';
import { nodeDb } from '../db/nodeDb.testing';
import { EMPTY_DATA, loadAll, saveChanges, type StoredData } from '../db/repository';
import { changesFrom, type ClinicChange } from '../clinicChange';
import { commitChange } from '../commit';
import { DEMO_NOW, demoData } from '../demo';
import type { Closure, WorkingHours } from '../types';

const [first, second] = demoData.appointments;
const [room] = demoData.rooms;
const [hours] = demoData.workingHours;
if (!first || !second || !room || !hours) throw new Error('The demo day needs visits, a room and hours');

const closure = (id: string): Closure => ({ id, roomId: null, kind: 'days', from: '2026-12-22', to: '2026-12-23' });
const synced = closure('synced-in');

describe('changesFrom', () => {
  let db: ReturnType<typeof nodeDb>;
  const queued = () => db.getAllAsync('SELECT table_name, row_id FROM outbox ORDER BY rowid', []);

  /** Saves a change as the store does, and gives the data after it and the one before. */
  const save = async (change: ClinicChange) => {
    const before = await loadAll(db);
    const saved = await commitChange(
      before,
      (state) => ({ ...change(state), patients: state.patients }),
      (from, to) => saveChanges(db, from, to),
      DEMO_NOW,
    );
    if (!saved || saved === 'outdated') throw new Error('Not saved');
    return { before, saved };
  };
  /** Rows the cloud brought: in the database, and nothing to send back. */
  const sync = async (edit: (data: StoredData) => StoredData) => {
    const data = await loadAll(db);
    await saveChanges(db, data, edit(data));
    await db.runAsync('DELETE FROM outbox', []);
  };

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
    await saveChanges(db, EMPTY_DATA, demoData);
    await db.runAsync('DELETE FROM outbox', []);
  });
  afterEach(() => db.close());

  it('keeps a row synced in meanwhile, on save and on undo', async () => {
    const base = await loadAll(db);
    const change = changesFrom(base, { ...base, closures: [...base.closures, closure('mine')] });
    await sync((data) => ({ ...data, closures: [...data.closures, synced] }));

    const { before, saved } = await save(change);
    expect(saved.closures.map(({ id }) => id)).toEqual(['synced-in', 'mine']);
    expect(await queued()).toEqual([{ table_name: 'closures', row_id: 'mine' }]);

    await db.runAsync('DELETE FROM outbox', []);
    await sync((data) => ({ ...data, closures: [...data.closures, closure('later')] }));
    await save(changesFrom(saved, before));
    expect((await loadAll(db)).closures.map(({ id }) => id)).toEqual(['synced-in', 'later']);
    expect(await queued()).toEqual([{ table_name: 'closures', row_id: 'mine' }]);
  });

  it('does not write what the screen rebuilt without changing', async () => {
    const base = await loadAll(db);
    const change = changesFrom(base, { ...base, rooms: base.rooms.map((item) => ({ ...item })) });
    await sync((data) => ({
      ...data,
      rooms: data.rooms.map((item) => (item.id === room.id ? { ...item, name: 'З хмари' } : item)),
    }));

    await save(change);
    expect((await loadAll(db)).rooms.find(({ id }) => id === room.id)?.name).toBe('З хмари');
    expect(await queued()).toEqual([]);
  });

  it('does not bring back a row taken away meanwhile', async () => {
    const base = await loadAll(db);
    const change = changesFrom(base, {
      ...base,
      appointments: base.appointments.map((item) => (item.id === first.id ? { ...item, durationMin: 90 } : item)),
    });
    await sync((data) => ({ ...data, appointments: data.appointments.filter(({ id }) => id !== first.id) }));

    await save(change);
    expect((await loadAll(db)).appointments.map(({ id }) => id)).not.toContain(first.id);
    expect(await queued()).toEqual([]);
  });

  it('brings back on undo only what the save removed', async () => {
    await sync((data) => ({ ...data, closures: [closure('a'), closure('b')] }));
    const base = await loadAll(db);
    const { before, saved } = await save(
      changesFrom(base, { ...base, closures: base.closures.filter(({ id }) => id !== 'a') }),
    );
    await sync((data) => ({ ...data, closures: data.closures.filter(({ id }) => id !== 'b') }));

    await save(changesFrom(saved, before));
    expect((await loadAll(db)).closures.map(({ id }) => id)).toEqual(['a']);
  });

  it('gives a weekday the hours saved here, in place of those that arrived meanwhile', async () => {
    const { id, ...rest } = hours;
    await sync((data) => ({ ...data, workingHours: data.workingHours.filter((item) => item.id !== id) }));
    const base = await loadAll(db);
    const mine: WorkingHours = { ...rest, id: 'hours-mine', end: '15:00' };
    const change = changesFrom(base, { ...base, workingHours: [...base.workingHours, mine] });
    await sync((data) => ({ ...data, workingHours: [...data.workingHours, hours] }));

    await save(change);
    const day = (await loadAll(db)).workingHours.filter(
      (item) => item.roomId === mine.roomId && item.weekday === mine.weekday,
    );
    expect(day).toEqual([mine]);
  });
});
