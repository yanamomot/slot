import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { SYNC_BATCH_ROWS, SYNC_PULL_OVERLAP } from '@/config';
import { demoId } from '@/data/demoIds';

import { migrate } from '../../db/migrate';
import { nodeDb } from '../../db/nodeDb.testing';
import { loadAll } from '../../db/repository';
import { pullChanges, type CloudReader, type PullTable } from '../pull';
import type { CloudFailure } from '../push';

type CloudRecord = Record<string, unknown> & { version: number };

const STAMPS = { created_at: '2026-12-01T08:00:00+00:00', updated_at: '2026-12-01T08:00:00+00:00', deleted: false };
const ROOM = demoId('room-endo');
const SERVICE = demoId('svc-gastro');
const PATIENT = demoId('pt-koval');
const VISIT = demoId('apt-dec1-1');

const room = (version: number, extra: Partial<CloudRecord> = {}): CloudRecord => ({
  id: ROOM,
  name: 'Ендоскопія',
  color: 'blue',
  hidden: false,
  ...STAMPS,
  version,
  ...extra,
});
const patient = (id: string, version: number): CloudRecord => ({
  id,
  name: 'Тестова Пацієнтка',
  phone_e164: '+380671234567',
  ...STAMPS,
  version,
});
const visit = (version: number): CloudRecord => ({
  id: VISIT,
  patient_id: PATIENT,
  service_id: SERVICE,
  room_id: ROOM,
  starts_at: '2026-12-15T07:00:00+00:00',
  duration_min: 30,
  price_kop: 120000,
  status: 'active',
  attended: true,
  reminder: 'confirmed',
  reminder_at: '2026-12-14T13:30:00.123+00:00',
  ...STAMPS,
  version,
});

/** A cloud in memory that answers reads like PostgREST: newer than a version, oldest first, limited. */
const fakeCloud = () => {
  const tables = new Map<PullTable, CloudRecord[]>();
  const reads: { table: PullTable; afterVersion: number }[] = [];
  let down: CloudFailure['kind'] | null = null;
  const read: CloudReader = async (table, _columns, afterVersion, limit) => {
    reads.push({ table, afterVersion });
    if (down) return { ok: false, failure: { kind: down, message: down } };
    const rows = (tables.get(table) ?? [])
      .filter((row) => row.version > afterVersion)
      .sort((a, b) => a.version - b.version)
      .slice(0, limit);
    return { ok: true, rows };
  };
  return {
    read,
    reads,
    put: (table: PullTable, ...rows: CloudRecord[]) => {
      const others = (tables.get(table) ?? []).filter((old) => !rows.some((row) => row.id === old.id));
      tables.set(table, [...others, ...rows]);
    },
    goDown: (kind: CloudFailure['kind'] | null) => {
      down = kind;
    },
  };
};

describe('pullChanges', () => {
  let db: ReturnType<typeof nodeDb>;
  let cloud: ReturnType<typeof fakeCloud>;
  const lastVersion = async () =>
    (await db.getFirstAsync<{ value: string }>("SELECT value FROM sync_state WHERE key = 'last_version'", []))?.value;

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
    cloud = fakeCloud();
  });
  afterEach(() => db.close());

  it('brings the cloud rows to the forms the phone writes', async () => {
    cloud.put('rooms', room(1));
    cloud.put('working_hours', {
      id: demoId('wh-endo-1'),
      room_id: ROOM,
      weekday: 1,
      start: '09:00:00',
      end: '15:00:00',
      ...STAMPS,
      version: 2,
    });
    cloud.put('patients', patient(PATIENT, 3));
    cloud.put('appointments', visit(4));
    cloud.put('settings', { key: 'retention_months', value: '6', ...STAMPS, version: 5 });

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: 5 });

    const data = await loadAll(db);
    expect(data.rooms).toEqual([{ id: ROOM, name: 'Ендоскопія', color: 'blue', hidden: false }]);
    expect(data.workingHours[0]).toMatchObject({ start: '09:00', end: '15:00' });
    expect(data.appointments[0]).toMatchObject({
      startsAt: '2026-12-15T09:00:00+02:00',
      attended: true,
      reminderAt: '2026-12-14T15:30:00+02:00',
    });
    expect(await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', ['retention_months'])).toEqual({
      value: '6',
    });
    expect(await lastVersion()).toBe('5');
    // Nothing pulled goes back up.
    expect(await db.getAllAsync('SELECT * FROM outbox', [])).toEqual([]);
  });

  it('reads again from a little below the last version and skips the rows it knows', async () => {
    cloud.put('rooms', room(SYNC_PULL_OVERLAP + 10));
    await pullChanges(db, cloud.read);
    cloud.reads.length = 0;

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: 0 });
    expect(cloud.reads[0]).toEqual({ table: 'rooms', afterVersion: 10 });
  });

  it('takes a newer version, a removal included', async () => {
    cloud.put('rooms', room(1));
    await pullChanges(db, cloud.read);
    cloud.put('rooms', room(2, { name: 'УЗІ' }));
    await pullChanges(db, cloud.read);
    expect((await loadAll(db)).rooms[0]?.name).toBe('УЗІ');

    cloud.put('rooms', room(3, { deleted: true }));
    await pullChanges(db, cloud.read);
    expect((await loadAll(db)).rooms).toEqual([]);
  });

  it('leaves a row the phone changed and has not sent yet', async () => {
    cloud.put('rooms', room(1));
    await pullChanges(db, cloud.read);
    await db.runAsync("UPDATE rooms SET name = 'Нова назва' WHERE id = ?", [ROOM]);
    await db.runAsync('INSERT INTO outbox (table_name, row_id) VALUES (?, ?)', ['rooms', ROOM]);

    cloud.put('rooms', room(2, { name: 'УЗІ' }));
    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: 0 });
    expect((await loadAll(db)).rooms[0]?.name).toBe('Нова назва');
  });

  it('reads a long table page by page', async () => {
    const ids = Array.from(
      { length: SYNC_BATCH_ROWS + 1 },
      (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    );
    cloud.put('patients', ...ids.map((id, index) => patient(id, index + 1)));

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: SYNC_BATCH_ROWS + 1 });
    expect(cloud.reads.filter(({ table }) => table === 'patients')).toEqual([
      { table: 'patients', afterVersion: 0 },
      { table: 'patients', afterVersion: SYNC_BATCH_ROWS },
    ]);
  });

  it('applies nothing when one row cannot be taken', async () => {
    cloud.put('rooms', room(1));
    cloud.put('patients', { ...patient(PATIENT, 2), phone_e164: '067' });

    const result = await pullChanges(db, cloud.read);

    expect(result.kind).toBe('invalid');
    expect((await loadAll(db)).rooms).toEqual([]);
    expect(await lastVersion()).toBeUndefined();
  });

  it('stops without a change when the cloud cannot be reached', async () => {
    cloud.put('rooms', room(1));
    cloud.goDown('offline');

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'offline' });
    expect((await loadAll(db)).rooms).toEqual([]);
  });
});
