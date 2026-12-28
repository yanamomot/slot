import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { migrate } from '../migrate';
import { nodeDb } from '../nodeDb.testing';
import { applyRetention, cleanupDue, lastCleanup } from '../retention';

const NOW = new Date('2026-12-15T08:00:00Z');
// Moments as the cloud stamps them (UTC) and as the phone stores visits (the clinic's offset).
const LONG_AGO = '2025-12-01T08:00:00+00:00';
const FORTY_DAYS_AGO = '2026-11-05T08:00:00+00:00';
const RECENTLY = '2026-12-10T08:00:00+00:00';
const PAST_VISIT = '2026-01-10T10:00:00+02:00';
const FUTURE_VISIT = '2027-01-10T10:00:00+02:00';

describe('applyRetention', () => {
  let db: ReturnType<typeof nodeDb>;
  const ids = async (table: string) =>
    (await db.getAllAsync<{ id: string }>(`SELECT id FROM ${table} ORDER BY id`, [])).map(({ id }) => id);
  const patient = (id: string, updatedAt: string, deleted = 0) =>
    db.runAsync(
      "INSERT INTO patients (id, name, phone_e164, updated_at, deleted) VALUES (?, 'Тест', '+380500000000', ?, ?)",
      [id, updatedAt, deleted],
    );
  const visit = (id: string, patientId: string, startsAt: string, updatedAt = LONG_AGO, deleted = 0) =>
    db.runAsync(
      `INSERT INTO appointments (id, patient_id, service_id, room_id, starts_at, duration_min, price_kop, status,
        updated_at, deleted) VALUES (?, ?, 'svc', 'room', ?, 30, 0, 'active', ?, ?)`,
      [id, patientId, startsAt, updatedAt, deleted],
    );
  const queue = (table: string, id: string) =>
    db.runAsync('INSERT INTO outbox (table_name, row_id) VALUES (?, ?)', [table, id]);

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
  });
  afterEach(() => db.close());

  it('does nothing before the first sync brought the settings', async () => {
    await visit('old', 'p', PAST_VISIT);
    expect(await applyRetention(db, NOW)).toBeNull();
    expect(await ids('appointments')).toEqual(['old']);
    expect(await lastCleanup(db)).toBeNull();
  });

  describe('with a window of 6 months', () => {
    beforeEach(async () => {
      await db.runAsync("INSERT INTO settings (key, value, updated_at) VALUES ('retention_months', '6', ?)", [
        RECENTLY,
      ]);
    });

    it('deletes past visits older than the window and keeps the future ones', async () => {
      await visit('old', 'p1', PAST_VISIT);
      await visit('future', 'p2', FUTURE_VISIT);
      await visit('trace', 'p2', FUTURE_VISIT, FORTY_DAYS_AGO, 1);
      await visit('fresh-trace', 'p2', FUTURE_VISIT, RECENTLY, 1);

      expect(await applyRetention(db, NOW)).toBe(2);
      expect(await ids('appointments')).toEqual(['fresh-trace', 'future']);
    });

    it('deletes people with no visit left only when their row is older than the window', async () => {
      await patient('gone', LONG_AGO);
      await patient('just-booked', RECENTLY);
      await patient('with-visit', LONG_AGO);
      await patient('with-old-visit', LONG_AGO);
      await visit('future', 'with-visit', FUTURE_VISIT);
      await visit('old', 'with-old-visit', PAST_VISIT);

      await applyRetention(db, NOW);
      expect(await ids('patients')).toEqual(['just-booked', 'with-visit']);
    });

    it('deletes closures that ended before the window', async () => {
      await db.runAsync(
        "INSERT INTO closures (id, date_from, date_to) VALUES ('old', '2026-01-01', '2026-01-02'), ('next', '2026-12-31', '2026-12-31')",
        [],
      );
      await applyRetention(db, NOW);
      expect(await ids('closures')).toEqual(['next']);
    });

    it('keeps the trace of a service or room that rows still point to', async () => {
      await db.runAsync(
        `INSERT INTO rooms (id, name, color, hidden, updated_at, deleted) VALUES
          ('room', 'Тест', 'blue', 0, ?, 1), ('lone-room', 'Тест', 'blue', 0, ?, 1)`,
        [FORTY_DAYS_AGO, FORTY_DAYS_AGO],
      );
      await db.runAsync(
        `INSERT INTO services (id, room_id, name, duration_min, price_kop, hidden, updated_at, deleted) VALUES
          ('svc', 'room', 'Тест', 30, 0, 0, ?, 1)`,
        [FORTY_DAYS_AGO],
      );
      await visit('future', 'p', FUTURE_VISIT);

      await applyRetention(db, NOW);
      expect(await ids('services')).toEqual(['svc']);
      expect(await ids('rooms')).toEqual(['room']);
    });

    it('deletes the old trace of an add-on, and keeps a service an add-on still points to', async () => {
      await db.runAsync(
        `INSERT INTO services (id, room_id, name, duration_min, price_kop, hidden, updated_at, deleted) VALUES
          ('svc-kept', 'room', 'Тест', 30, 0, 0, ?, 1), ('svc-gone', 'room', 'Тест', 30, 0, 0, ?, 1)`,
        [FORTY_DAYS_AGO, FORTY_DAYS_AGO],
      );
      await db.runAsync(
        `INSERT INTO service_addons (id, service_id, name, hidden, updated_at, deleted) VALUES
          ('addon-live', 'svc-kept', 'Наркоз', 0, ?, 0), ('addon-trace', 'svc-gone', 'Біопсія', 0, ?, 1)`,
        [FORTY_DAYS_AGO, FORTY_DAYS_AGO],
      );

      await applyRetention(db, NOW);
      expect(await ids('service_addons')).toEqual(['addon-live']);
      expect(await ids('services')).toEqual(['svc-kept']);
    });

    it('never deletes a row still queued for the cloud, and queues nothing itself', async () => {
      await visit('old-queued', 'p', PAST_VISIT);
      await patient('person-queued', LONG_AGO);
      await queue('appointments', 'old-queued');
      await queue('patients', 'person-queued');

      expect(await applyRetention(db, NOW)).toBe(0);
      expect(await ids('appointments')).toEqual(['old-queued']);
      expect(await ids('patients')).toEqual(['person-queued']);
      expect(await db.getAllAsync('SELECT table_name, row_id FROM outbox ORDER BY row_id', [])).toHaveLength(2);
    });

    it('takes a refused row outside the window with its refusal, and keeps a refused one inside it', async () => {
      await visit('old-refused', 'p', PAST_VISIT);
      await visit('future-refused', 'p', FUTURE_VISIT);
      await queue('appointments', 'old-refused');
      await queue('appointments', 'future-refused');
      await db.runAsync("UPDATE outbox SET rejected = '23503: missing service'", []);

      expect(await applyRetention(db, NOW)).toBe(1);
      expect(await ids('appointments')).toEqual(['future-refused']);
      expect(await db.getAllAsync('SELECT row_id FROM outbox', [])).toEqual([{ row_id: 'future-refused' }]);
    });

    it('takes the window from the settings, not from the code', async () => {
      await db.runAsync("UPDATE settings SET value = '24' WHERE key = 'retention_months'", []);
      await visit('old', 'p', PAST_VISIT);
      expect(await applyRetention(db, NOW)).toBe(0);
      expect(await ids('appointments')).toEqual(['old']);
    });

    it('takes a clock far ahead for no later than the newest stamp of the server', async () => {
      await visit('old', 'p1', PAST_VISIT);
      await visit('recent', 'p2', '2026-11-20T10:00:00+02:00');
      await visit('future', 'p3', FUTURE_VISIT);
      await visit('fresh-trace', 'p3', FUTURE_VISIT, FORTY_DAYS_AGO, 1);
      await patient('p3', RECENTLY);

      await applyRetention(db, new Date('2028-03-01T08:00:00Z'));

      // 40 days old by the server's last stamp, 10 days after FORTY_DAYS_AGO + 30: only that trace goes.
      expect(await ids('appointments')).toEqual(['future', 'recent']);
      expect(await ids('patients')).toEqual(['p3']);
    });

    it('deletes nothing before the server has stamped any row', async () => {
      await db.runAsync('UPDATE settings SET updated_at = NULL', []);
      await db.runAsync("INSERT INTO closures (id, date_from, date_to) VALUES ('old', '2026-01-01', '2026-01-02')", []);
      expect(await applyRetention(db, NOW)).toBeNull();
      expect(await ids('closures')).toEqual(['old']);
      expect(await lastCleanup(db)).toBeNull();
    });

    it('remembers when it ran', async () => {
      await applyRetention(db, NOW);
      expect(await lastCleanup(db)).toBe(NOW.getTime());
    });
  });
});

describe('cleanupDue', () => {
  const now = NOW.getTime();
  const hour = 60 * 60 * 1000;

  it('runs once a day', () => {
    expect(cleanupDue(null, now)).toBe(true);
    expect(cleanupDue(now - hour, now)).toBe(false);
    expect(cleanupDue(now - 24 * hour, now)).toBe(true);
  });

  it('runs when the last one was written by a clock that was ahead', () => {
    expect(cleanupDue(now + 365 * 24 * hour, now)).toBe(true);
  });
});
