import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { SYNC_BATCH_ROWS, SYNC_PULL_OVERLAP } from '@/config';
import { demoId } from '@/data/demoIds';

import { migrate } from '../../db/migrate';
import { nodeDb } from '../../db/nodeDb.testing';
import { loadAll } from '../../db/repository';
import { cloudFellBehind, hasPulled, pullChanges, type CloudCounter, type CloudReader, type PullTable } from '../pull';
import type { CloudFailure } from '../push';
import { restoreFromCloud, type RestoreProgress } from '../restore';
import { forgetServerClock, measureServerClock } from '../serverClock';
import { syncOnce, type Cloud } from '../sync';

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
  addons: [{ id: 'a1', name: 'Біопсія', minutes: 10, priceKop: null }],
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
  const count: CloudCounter = async (table) => {
    if (down) return { ok: false, failure: { kind: down, message: down } };
    return { ok: true, count: (tables.get(table) ?? []).length };
  };
  return {
    read,
    count,
    reads,
    put: (table: PullTable, ...rows: CloudRecord[]) => {
      const others = (tables.get(table) ?? []).filter((old) => !rows.some((row) => row.id === old.id));
      tables.set(table, [...others, ...rows]);
    },
    /** A row the server's retention took away for good: no trace of it is left to pull. */
    purge: (table: PullTable, id: string) => {
      tables.set(
        table,
        (tables.get(table) ?? []).filter((row) => row.id !== id),
      );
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

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: 5, requeued: 0 });

    const data = await loadAll(db);
    expect(data.rooms).toEqual([{ id: ROOM, name: 'Ендоскопія', color: 'blue', hidden: false }]);
    expect(data.workingHours[0]).toMatchObject({ start: '09:00', end: '15:00' });
    expect(data.appointments[0]).toMatchObject({
      startsAt: '2026-12-15T09:00:00+02:00',
      attended: true,
      reminderAt: '2026-12-14T15:30:00+02:00',
      addons: [{ id: 'a1', name: 'Біопсія', minutes: 10, priceKop: null }],
    });
    expect(await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', ['retention_months'])).toEqual({
      value: '6',
    });
    expect(await lastVersion()).toBe('5');
    // Nothing pulled goes back up.
    expect(await db.getAllAsync('SELECT * FROM outbox', [])).toEqual([]);
  });

  it('takes an empty cloud of a new clinic for empty, not for one put back from a backup', async () => {
    const link = { send: () => Promise.reject(new Error('Nothing is queued')), read: cloud.read, count: cloud.count };
    expect(await syncOnce(db, link)).toMatchObject({ kind: 'done' });
    expect(await lastVersion()).toBe('0');

    // Nothing in the cloud yet is no backup: the next sync is an ordinary one, not a full reload.
    expect(await cloudFellBehind(db, cloud.read)).toEqual({ ok: true, behind: false });
  });

  it('reads again from a little below the last version and skips the rows it knows', async () => {
    cloud.put('rooms', room(SYNC_PULL_OVERLAP + 10));
    await pullChanges(db, cloud.read);
    cloud.reads.length = 0;

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: 0, requeued: 0 });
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
    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: 0, requeued: 0 });
    expect((await loadAll(db)).rooms[0]?.name).toBe('Нова назва');
  });

  it('reads a long table page by page', async () => {
    const ids = Array.from(
      { length: SYNC_BATCH_ROWS + 1 },
      (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    );
    cloud.put('patients', ...ids.map((id, index) => patient(id, index + 1)));

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'done', changed: SYNC_BATCH_ROWS + 1, requeued: 0 });
    expect(cloud.reads.filter(({ table }) => table === 'patients')).toEqual([
      { table: 'patients', afterVersion: 0 },
      { table: 'patients', afterVersion: SYNC_BATCH_ROWS },
      { table: 'patients', afterVersion: SYNC_BATCH_ROWS + 1 },
    ]);
  });

  it('reads all of a table when the cloud gives fewer rows a request than asked for', async () => {
    cloud.put(
      'patients',
      ...[1, 2, 3].map((version) => patient(`00000000-0000-4000-8000-00000000000${version}`, version)),
    );
    const capped: CloudReader = (table, columns, afterVersion) => cloud.read(table, columns, afterVersion, 2);

    expect(await pullChanges(db, capped)).toEqual({ kind: 'done', changed: 3, requeued: 0 });
    expect(await lastVersion()).toBe('3');
  });

  it('applies nothing when one row cannot be taken', async () => {
    cloud.put('rooms', room(1));
    cloud.put('patients', { ...patient(PATIENT, 2), phone_e164: '067' });

    const result = await pullChanges(db, cloud.read);

    // Where it is and what is wrong, never the value itself.
    expect(result).toEqual({
      kind: 'invalid',
      message: `patients row ${PATIENT} not understood, phone_e164 invalid_format`,
    });
    expect((await loadAll(db)).rooms).toEqual([]);
    expect(await lastVersion()).toBeUndefined();
  });

  it('names only the table of a row without a usable id, never its values', async () => {
    cloud.put('rooms', room(1, { id: 'Ендоскопія' }));

    expect(await pullChanges(db, cloud.read)).toEqual({
      kind: 'invalid',
      message: 'rooms row not understood, id invalid_format',
    });
  });

  it('names the table and the code of a read the cloud refuses', async () => {
    const refusing: CloudReader = async () => ({
      ok: false,
      failure: { kind: 'rejected', message: '42703: column rooms.color does not exist' },
    });
    expect(await pullChanges(db, refusing)).toEqual({ kind: 'invalid', message: 'rooms read refused, 42703' });
  });

  it('stops without a change when the cloud cannot be reached', async () => {
    cloud.put('rooms', room(1));
    cloud.goDown('offline');

    expect(await pullChanges(db, cloud.read)).toEqual({ kind: 'offline' });
    expect((await loadAll(db)).rooms).toEqual([]);
  });

  it('reads everything again from scratch: what the window took goes, queued rows stay', async () => {
    const queued = demoId('pt-shevchuk');
    cloud.put('rooms', room(1));
    cloud.put('patients', { ...patient(PATIENT, 2), updated_at: '2025-01-01T08:00:00+00:00' });
    cloud.put('settings', { key: 'retention_months', value: '6', ...STAMPS, version: 3 });
    await pullChanges(db, cloud.read);
    await db.runAsync("INSERT INTO patients (id, name, phone_e164) VALUES (?, 'Нова Пацієнтка', '+380501112233')", [
      queued,
    ]);
    await db.runAsync('INSERT INTO outbox (table_name, row_id) VALUES (?, ?)', ['patients', queued]);

    cloud.purge('patients', PATIENT);
    cloud.reads.length = 0;
    const applied: [number, number][] = [];
    const result = await pullChanges(db, cloud.read, {
      fromScratch: true,
      onApplied: (done, total) => applied.push([done, total]),
    });

    expect(result.kind).toBe('done');
    expect(applied).toEqual([
      [0, 2],
      [2, 2],
    ]);
    expect(cloud.reads[0]?.afterVersion).toBe(0);
    const data = await loadAll(db);
    expect(data.patients.map(({ id }) => id)).toEqual([queued]);
    expect(data.rooms.map(({ id }) => id)).toEqual([ROOM]);
  });
});

/** An answer of the cloud's database dated `at`, as the phone's requests note it. */
const cloudAnswersAt = async (at: string) => {
  const date = new Date(at).toUTCString();
  await measureServerClock(async () => new Response(null, { headers: { date } }))('https://example.test/rest/v1/rooms');
};

describe('a full reload of a cloud that lacks rows of the phone', () => {
  const NEWER_PATIENT = demoId('pt-shevchuk');
  const NEWER_VISIT = demoId('apt-dec1-2');
  let db: ReturnType<typeof nodeDb>;
  let cloud: ReturnType<typeof fakeCloud>;

  const outbox = () => db.getAllAsync('SELECT table_name, row_id FROM outbox ORDER BY table_name, row_id', []);
  const future = (version: number, extra: Partial<CloudRecord> = {}): CloudRecord => ({
    ...visit(version),
    starts_at: '2027-06-15T07:00:00+00:00',
    ...extra,
  });
  const hours = (id: string, version: number): CloudRecord => ({
    id,
    room_id: ROOM,
    weekday: 1,
    start: '09:00:00',
    end: '15:00:00',
    ...STAMPS,
    version,
  });
  /** The phone has read all of it, and afterwards the cloud is put back to a copy without the newer rows. */
  const restoreCloudWithout = async (...gone: [PullTable, string][]) => {
    await pullChanges(db, cloud.read);
    for (const [table, id] of gone) cloud.purge(table, id);
  };

  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date('2026-12-15T08:00:00Z') });
    db = nodeDb();
    await migrate(db);
    cloud = fakeCloud();
    cloud.put('settings', { key: 'retention_months', value: '6', ...STAMPS, version: 1 });
    cloud.put('rooms', room(2));
    cloud.put('patients', patient(PATIENT, 3));
    cloud.put('appointments', future(4));
  });
  afterEach(() => {
    db.close();
    forgetServerClock();
    jest.useRealTimers();
  });

  it('keeps a row newer than the cloud and queues it', async () => {
    cloud.put('patients', patient(NEWER_PATIENT, 100));
    cloud.put('appointments', future(101, { id: NEWER_VISIT, patient_id: NEWER_PATIENT }));
    await restoreCloudWithout(['patients', NEWER_PATIENT], ['appointments', NEWER_VISIT]);

    const result = await pullChanges(db, cloud.read, { fromScratch: true });

    expect(result).toMatchObject({ kind: 'done', requeued: 2 });
    expect((await loadAll(db)).appointments.map(({ id }) => id).sort()).toEqual([VISIT, NEWER_VISIT].sort());
    expect((await loadAll(db)).patients).toHaveLength(2);
    expect(await outbox()).toEqual([
      { table_name: 'appointments', row_id: NEWER_VISIT },
      { table_name: 'patients', row_id: NEWER_PATIENT },
    ]);
  });

  it('keeps the newer values of a row the cloud holds older, a removal included', async () => {
    cloud.put('rooms', room(100, { name: 'УЗІ' }));
    cloud.put('appointments', future(101, { deleted: true }));
    await pullChanges(db, cloud.read);
    cloud.put('rooms', room(2));
    cloud.put('appointments', future(4));

    expect(await pullChanges(db, cloud.read, { fromScratch: true })).toMatchObject({ requeued: 2 });

    const data = await loadAll(db);
    expect(data.rooms[0]?.name).toBe('УЗІ');
    expect(data.appointments).toEqual([]);
    expect(await outbox()).toEqual([
      { table_name: 'appointments', row_id: VISIT },
      { table_name: 'rooms', row_id: ROOM },
    ]);
  });

  it('notices a cloud put back from a backup before the queue goes up and hides it', async () => {
    // The phone read version 7; the copy the cloud was put back from ends at 4.
    cloud.put('patients', patient(NEWER_PATIENT, 7));
    await restoreCloudWithout(['patients', NEWER_PATIENT]);
    // Three changes of the phone wait; going up, they take versions 5 to 7 and reach the last one read.
    await db.runAsync(
      "INSERT INTO outbox (table_name, row_id) VALUES ('rooms', ?), ('patients', ?), ('appointments', ?)",
      [ROOM, PATIENT, VISIT],
    );
    // The cloud takes each row as it is and stamps it with its next version.
    const again: Record<string, (version: number) => CloudRecord> = {
      rooms: (version) => room(version),
      patients: (version) => patient(PATIENT, version),
      appointments: (version) => future(version),
    };
    let version = 4;
    const send: Cloud['send'] = async (table, rows) => {
      const stamps = rows.map((row) => ({ id: String(row.id), version: ++version, updatedAt: STAMPS.updated_at }));
      const record = again[table];
      if (!record) throw new Error(`No cloud form of ${table} in this test`);
      cloud.put(table, ...stamps.map((stamp) => record(stamp.version)));
      return { ok: true, stamps };
    };

    const outcome = await syncOnce(db, { send, read: cloud.read, count: cloud.count });

    expect(outcome).toMatchObject({ kind: 'done', sent: 3, requeued: 1 });
    expect(await outbox()).toEqual([{ table_name: 'patients', row_id: NEWER_PATIENT }]);
  });

  it('still reloads everything when the app stopped after the push and before the reload', async () => {
    // The phone read up to LAST; the copy ends at 4, and the three rows going up reach LAST again.
    const LAST = SYNC_PULL_OVERLAP + 100;
    cloud.put('patients', patient(NEWER_PATIENT, LAST));
    await restoreCloudWithout(['patients', NEWER_PATIENT]);
    await db.runAsync(
      "INSERT INTO outbox (table_name, row_id) VALUES ('rooms', ?), ('patients', ?), ('appointments', ?)",
      [ROOM, PATIENT, VISIT],
    );
    const again: Record<string, (version: number) => CloudRecord> = {
      rooms: (version) => room(version),
      patients: (version) => patient(PATIENT, version),
      appointments: (version) => future(version),
    };
    let version = LAST - 3;
    const send: Cloud['send'] = async (table, rows) => {
      const stamps = rows.map((row) => ({ id: String(row.id), version: ++version, updatedAt: STAMPS.updated_at }));
      const record = again[table];
      if (!record) throw new Error(`No cloud form of ${table} in this test`);
      cloud.put(table, ...stamps.map((stamp) => record(stamp.version)));
      // The queue is up, and the app stops before the reload: here the network goes.
      if (table === 'appointments') cloud.goDown('offline');
      return { ok: true, stamps };
    };
    const link = { send, read: cloud.read, count: cloud.count };
    expect(await syncOnce(db, link)).toEqual({ kind: 'offline' });
    cloud.goDown(null);

    // The cloud now reaches the last version read again, yet it still lacks the row saved after the copy.
    expect(await syncOnce(db, link)).toMatchObject({ kind: 'done', requeued: 1 });
    expect(await outbox()).toEqual([{ table_name: 'patients', row_id: NEWER_PATIENT }]);
    // Done once: the next sync is an ordinary one, it does not read from the beginning.
    cloud.reads.length = 0;
    expect(await syncOnce(db, link)).toMatchObject({ kind: 'done', requeued: 0 });
    expect(cloud.reads.some(({ afterVersion }) => afterVersion === 0)).toBe(false);
  });

  it('notices by itself that the cloud fell behind, on an ordinary pull', async () => {
    cloud.put('patients', patient(NEWER_PATIENT, SYNC_PULL_OVERLAP + 100));
    await restoreCloudWithout(['patients', NEWER_PATIENT]);

    expect(await pullChanges(db, cloud.read)).toMatchObject({ kind: 'done', requeued: 1 });
    expect(await outbox()).toEqual([{ table_name: 'patients', row_id: NEWER_PATIENT }]);
    // The last version read is the cloud's again, so the next pull is an ordinary one.
    cloud.reads.length = 0;
    expect(await pullChanges(db, cloud.read)).toMatchObject({ requeued: 0 });
    // One pass over the pages: a second start from the beginning would mean it took the cloud for behind again.
    expect(cloud.reads.filter(({ table }) => table === 'rooms')).toEqual([
      { table: 'rooms', afterVersion: 0 },
      { table: 'rooms', afterVersion: 2 },
    ]);
  });

  it('does not send back a visit older than the window', async () => {
    cloud.put('appointments', future(100, { id: NEWER_VISIT, starts_at: '2025-01-15T07:00:00+00:00' }));
    await restoreCloudWithout(['appointments', NEWER_VISIT]);

    expect(await pullChanges(db, cloud.read, { fromScratch: true })).toMatchObject({ requeued: 0 });
    expect((await loadAll(db)).appointments.map(({ id }) => id)).toEqual([VISIT]);
  });

  it('does not send back what the server purged while the phone was away, nor delete it on the clock alone', async () => {
    const old = { ...patient(NEWER_PATIENT, 100), updated_at: '2025-12-01T08:00:00+00:00' };
    cloud.put('patients', old);
    cloud.put(
      'appointments',
      future(101, { id: NEWER_VISIT, patient_id: NEWER_PATIENT, starts_at: '2026-07-01T07:00:00+00:00' }),
    );
    await restoreCloudWithout(['patients', NEWER_PATIENT], ['appointments', NEWER_VISIT]);
    jest.setSystemTime(new Date('2027-02-01T08:00:00Z'));
    await cloudAnswersAt('2027-02-01T08:00:00Z');

    expect(await pullChanges(db, cloud.read, { fromScratch: true })).toMatchObject({ requeued: 0 });
    // The newest stamp (1 December) does not yet prove the visit old: it stays on the phone.
    expect((await loadAll(db)).appointments).toHaveLength(2);
  });

  describe('with the clock of the phone a year ahead', () => {
    const SINCE_BACKUP = '2026-12-14T07:00:00+00:00';
    const bookedSinceBackup = async () => {
      cloud.put('patients', patient(NEWER_PATIENT, 100));
      cloud.put('appointments', future(101, { id: NEWER_VISIT, patient_id: NEWER_PATIENT, starts_at: SINCE_BACKUP }));
      await restoreCloudWithout(['patients', NEWER_PATIENT], ['appointments', NEWER_VISIT]);
      jest.setSystemTime(new Date('2027-12-15T08:00:00Z'));
    };

    it('sends back what was booked after the backup, by the newest stamp when the cloud gave no time', async () => {
      await bookedSinceBackup();

      expect(await pullChanges(db, cloud.read, { fromScratch: true })).toMatchObject({ requeued: 2 });
      expect(await outbox()).toEqual([
        { table_name: 'appointments', row_id: NEWER_VISIT },
        { table_name: 'patients', row_id: NEWER_PATIENT },
      ]);
    });

    it('sends it back by the time the cloud gave', async () => {
      await bookedSinceBackup();
      await cloudAnswersAt('2026-12-15T08:00:00Z');

      expect(await pullChanges(db, cloud.read, { fromScratch: true })).toMatchObject({ requeued: 2 });
    });
  });

  it('lets the cloud hours take the slot of hours only the phone has', async () => {
    const mine = demoId('wh-endo-2');
    const theirs = demoId('wh-endo-1');
    cloud.put('working_hours', hours(mine, 100));
    await restoreCloudWithout(['working_hours', mine]);
    cloud.put('working_hours', hours(theirs, 5));

    expect(await pullChanges(db, cloud.read, { fromScratch: true })).toMatchObject({ requeued: 0 });
    expect((await loadAll(db)).workingHours.map(({ id }) => id)).toEqual([theirs]);
  });

  it('lets the cloud hours take the slot of a refused row of the phone on an ordinary pull', async () => {
    const mine = demoId('wh-endo-2');
    const theirs = demoId('wh-endo-1');
    cloud.put('working_hours', hours(mine, 5));
    await pullChanges(db, cloud.read);
    // The phone's row waits in the queue (the cloud refused it); another writer put the same slot in the cloud.
    cloud.purge('working_hours', mine);
    await db.runAsync("INSERT INTO outbox (table_name, row_id) VALUES ('working_hours', ?)", [mine]);
    cloud.put('working_hours', hours(theirs, 6));

    expect(await pullChanges(db, cloud.read)).toMatchObject({ kind: 'done' });
    expect((await loadAll(db)).workingHours.map(({ id }) => id)).toEqual([theirs]);
    expect(await outbox()).toEqual([]);
  });

  it('keeps hours she set again while a pull was on its way', async () => {
    const before = demoId('wh-endo-1');
    const again = demoId('wh-endo-2');
    cloud.put('working_hours', hours(before, 5));
    await pullChanges(db, cloud.read);
    // While the cloud's rows are on their way, she turns Monday off and on again: the old row is removed,
    // a new one holds the day, both wait in the queue.
    let edited = false;
    const meanwhile: CloudReader = async (table, columns, afterVersion, limit) => {
      const answer = await cloud.read(table, columns, afterVersion, limit);
      if (table === 'working_hours' && !edited) {
        edited = true;
        await db.runAsync('UPDATE working_hours SET deleted = 1 WHERE id = ?', [before]);
        await db.runAsync(
          "INSERT INTO working_hours (id, room_id, weekday, start, \"end\") VALUES (?, ?, 1, '10:00', '14:00')",
          [again, ROOM],
        );
        await db.runAsync("INSERT INTO outbox (table_name, row_id) VALUES ('working_hours', ?), ('working_hours', ?)", [
          before,
          again,
        ]);
      }
      return answer;
    };

    expect(await pullChanges(db, meanwhile)).toMatchObject({ kind: 'done' });
    expect((await loadAll(db)).workingHours).toEqual([
      expect.objectContaining({ id: again, start: '10:00', end: '14:00' }),
    ]);
    expect(await outbox()).toEqual(
      [before, again].sort().map((rowId) => ({ table_name: 'working_hours', row_id: rowId })),
    );
  });
});

describe('restoreFromCloud', () => {
  let db: ReturnType<typeof nodeDb>;
  let cloud: ReturnType<typeof fakeCloud>;
  let link: Cloud;

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
    cloud = fakeCloud();
    link = {
      read: cloud.read,
      count: cloud.count,
      send: () => Promise.reject(new Error('A restore sends nothing')),
    };
  });
  afterEach(() => db.close());

  it('counts the rows first, then reports each page read, and marks the phone as restored', async () => {
    cloud.put('rooms', room(1));
    cloud.put('patients', patient(PATIENT, 2));
    cloud.put('appointments', visit(3));
    const progress: RestoreProgress[] = [];
    expect(await hasPulled(db)).toBe(false);

    expect((await restoreFromCloud(db, link, (step) => progress.push(step))).kind).toBe('done');

    expect(progress[0]).toEqual({ loaded: 0, total: 3 });
    expect(progress.at(-1)).toEqual({ loaded: 3, total: 3 });
    expect(await hasPulled(db)).toBe(true);
    expect((await loadAll(db)).appointments).toHaveLength(1);
  });

  it('marks a restore from an empty cloud as done too', async () => {
    expect((await restoreFromCloud(db, link, () => undefined)).kind).toBe('done');
    expect(await hasPulled(db)).toBe(true);
  });

  it('fails without a change when the cloud cannot be counted', async () => {
    cloud.put('rooms', room(1));
    cloud.goDown('cloudDown');

    expect(await restoreFromCloud(db, link, () => undefined)).toEqual({ kind: 'cloudDown' });
    expect(await hasPulled(db)).toBe(false);
  });
});
