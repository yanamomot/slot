# 1. Breaks by weekday

## Data

- Cloud (new migration): `daily_breaks` gets `weekday smallint not null check (weekday between 1 and 7)`. Each existing row becomes one row per weekday its room works (new ids), and the old row is marked deleted, so phones drop it through sync. The unique index `daily_breaks_room_active` goes; a plain index on `(room_id, weekday)` comes.
- Phone (new entry in `MIGRATIONS`, `src/data/db/schema.ts`): the same column. The phone does not convert its own rows (it would push copies with other ids next to the cloud's, and nothing stops duplicates once the unique index is gone). Instead the migration drops the local break rows and their outbox entries and resets the pull position of `daily_breaks`, so the cloud's converted rows come down. Only test phones hold breaks today; the clinic's phone has none. (Builder's call, made by the design author.)
- Between `db push` and the update reaching a phone, an old app that pulls two breaks of one room hits its local unique index and the pull fails. On slot-test this is accepted for the minutes between the two steps; slot-prod has no breaks yet, so the clinic's phone is not affected.
- `Clinic` in `src/data/types.ts`: breaks become a list per room per weekday instead of one per room.
- The database checks only `end > start`. Breaks inside the day's hours and not overlapping each other are checked by the app before save (as hours are now), because rules spanning rows are awkward to enforce in SQL with offline writes.

## Free time

- `freeTimes`, `nearestFree`, `busyOf` (`src/features/booking/slots.ts`) and the day view (`src/features/day/dayView.ts`) take the breaks of the room for that day's weekday. With several breaks each is a busy span; free times start after each one, as after a visit.

## Settings ("Години роботи", 10.2, `src/app/clinic/room/hours.tsx`)

- Under each working day: its breaks as "з … до …" rows, each removable, and "+ Перерва" (text to be approved). A day off has none.
- A new break gets a default length (`NEW_ROOM_BREAK` in `config.ts`), placed in the first free gap of that day.
- "+ Години" on a day off copies the hours and the breaks of the working day before it, as it copies hours now.
- Turning a day off removes its breaks. Changing hours so a break falls outside them, or two breaks overlapping, marks the row invalid and blocks "Зберегти", as invalid hours do now.
- A new room gets breaks from `NEW_ROOM_BREAK` on each of its default working days.
- The room screen's summary of hours (`hoursText.ts`) shows the breaks per day (wording to be approved).

## Conflicts

- `conflictsOf` (`src/features/settings/conflicts.ts`) compares the clinic before and after; it must see breaks per weekday. Visits that a new or longer break now covers go through the existing "перенесення конфліктів" flow (10.5): a new nearest time, or cancelled.
