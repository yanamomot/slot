// The local tables of the data model, built step by step: migration N brings a database from
// `PRAGMA user_version` N-1 to N. A shipped migration never changes; a new change is a new entry.
//
// Every table carries the sync fields. `updated_at` and `version` are set by the server, so they stay
// null until sync; `deleted` marks a row removed on the phone, so the removal can be sent too.
// No foreign keys: rows from the cloud may arrive in any order, and the cloud database checks them.
// `start` and `end` are quoted because END is an SQL keyword.

const SYNC = `
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT,
  version INTEGER,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))`;

const FIRST = `
CREATE TABLE app_users (
  user_id TEXT PRIMARY KEY NOT NULL,${SYNC}
);
CREATE TABLE rooms (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  hidden INTEGER NOT NULL CHECK (hidden IN (0, 1)),${SYNC}
);
CREATE TABLE working_hours (
  id TEXT PRIMARY KEY NOT NULL,
  room_id TEXT NOT NULL,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  "start" TEXT NOT NULL,
  "end" TEXT NOT NULL,${SYNC}
);
CREATE UNIQUE INDEX working_hours_room_weekday ON working_hours (room_id, weekday) WHERE deleted = 0;
CREATE TABLE daily_breaks (
  id TEXT PRIMARY KEY NOT NULL,
  room_id TEXT NOT NULL,
  "start" TEXT NOT NULL,
  "end" TEXT NOT NULL,${SYNC}
);
CREATE UNIQUE INDEX daily_breaks_room ON daily_breaks (room_id) WHERE deleted = 0;
CREATE TABLE services (
  id TEXT PRIMARY KEY NOT NULL,
  room_id TEXT NOT NULL,
  name TEXT NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  price_kop INTEGER NOT NULL CHECK (price_kop >= 0),
  hidden INTEGER NOT NULL CHECK (hidden IN (0, 1)),${SYNC}
);
CREATE TABLE patients (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,${SYNC}
);
CREATE INDEX patients_phone ON patients (phone_e164);
CREATE TABLE appointments (
  id TEXT PRIMARY KEY NOT NULL,
  patient_id TEXT NOT NULL,
  service_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  price_kop INTEGER NOT NULL CHECK (price_kop >= 0),
  status TEXT NOT NULL CHECK (status IN ('active', 'cancelled')),
  attended INTEGER CHECK (attended IN (0, 1)),
  reminder TEXT CHECK (reminder IN ('confirmed', 'no_answer')),
  reminder_at TEXT,${SYNC}
);
CREATE INDEX appointments_room_start ON appointments (room_id, starts_at);
CREATE INDEX appointments_patient ON appointments (patient_id);
CREATE TABLE closures (
  id TEXT PRIMARY KEY NOT NULL,
  room_id TEXT,
  date_from TEXT NOT NULL,
  date_to TEXT NOT NULL,
  "start" TEXT,
  "end" TEXT,${SYNC},
  CHECK (("start" IS NULL AND "end" IS NULL) OR ("start" IS NOT NULL AND "end" IS NOT NULL AND date_from = date_to))
);
CREATE TABLE settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,${SYNC}
);
`;

// The queue of what the cloud has not got yet, and how far the phone has read the cloud (stage 9).
// One entry per row, whatever its number of changes: the row itself is sent, as it is at that moment, so
// three edits of a visit go as one. `seq` grows with each change while the row waits, so a send that
// raced a newer change does not take the newer one off the queue.
const SECOND = `
CREATE TABLE outbox (
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  seq INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (table_name, row_id)
);
CREATE TABLE sync_state (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`;

// Why the cloud refused a queued row: it stays in the queue, apart from the rest, until it changes
// again or the developer sorts it out (docs: reliability, K2).
const THIRD = `
ALTER TABLE outbox ADD COLUMN rejected TEXT;
`;

// Breaks by weekday, and the add-ons of the procedures (docs: the add-ons design). The cloud turned
// each old break into one per working weekday, so the phone drops its own breaks, with what it had
// queued for them, and reads the cloud from the start again; a phone not yet synced has nothing to read.
const FOURTH = `
DELETE FROM outbox WHERE table_name = 'daily_breaks';
DROP TABLE daily_breaks;
CREATE TABLE daily_breaks (
  id TEXT PRIMARY KEY NOT NULL,
  room_id TEXT NOT NULL,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  "start" TEXT NOT NULL,
  "end" TEXT NOT NULL,${SYNC}
);
UPDATE sync_state SET value = '0' WHERE key = 'last_version';
CREATE TABLE service_addons (
  id TEXT PRIMARY KEY NOT NULL,
  service_id TEXT NOT NULL,
  name TEXT NOT NULL,
  duration_min INTEGER CHECK (duration_min > 0),
  price_kop INTEGER CHECK (price_kop >= 0),
  hidden INTEGER NOT NULL CHECK (hidden IN (0, 1)),${SYNC}
);
ALTER TABLE appointments ADD COLUMN addons TEXT NOT NULL DEFAULT '[]';
`;

export const MIGRATIONS: readonly string[] = [FIRST, SECOND, THIRD, FOURTH];
