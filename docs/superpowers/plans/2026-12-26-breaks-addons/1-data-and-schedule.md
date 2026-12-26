# Tasks 1–3: cloud and phone data, free time

### Task 1: Cloud migration

**Files:** Create `supabase/migrations/<ts>_breaks_weekday_addons.sql` (name via `npx supabase migration new breaks_weekday_addons`); Create `supabase/tests/addons.test.sql`; Modify `supabase/scripts/reset-test-to-demo.sql` only if it no longer runs.

**Produces:** `daily_breaks.weekday smallint not null check (weekday between 1 and 7)`, index `daily_breaks_room_weekday (room_id, weekday)`, unique index `daily_breaks_room_active` dropped; table `service_addons (id uuid pk, service_id uuid not null references services deferrable initially deferred, name text not null check (name <> ''), duration_min integer check (duration_min > 0), price_kop integer check (price_kop >= 0), hidden boolean not null default false, sync fields)` with the same triggers, RLS policies and grants as `services`; `appointments.addons jsonb not null default '[]' check (jsonb_typeof(addons) = 'array')`.

- [ ] Write `addons.test.sql` (pgTAP, one rolled-back transaction, like `rls.test.sql`): a listed user can insert and read a `service_addons` row; `anon` can do neither; an `addons` value `'{}'` is refused; an existing break row is replaced by one row per weekday its room works and the old row has `deleted = true`.
- [ ] Run it on slot-test through MCP `execute_sql` before the migration: expect failures (table missing).
- [ ] Write the migration: add `weekday` nullable, insert converted rows from `working_hours` of the same room, mark old rows deleted, set `weekday` on nothing left null, then `set not null`; the rest as above.
- [ ] Apply to slot-test (`npx supabase db push --remote=<slot-test URL>` or MCP `apply_migration` with the same file content), rerun `addons.test.sql` and `rls.test.sql`: all pass; `get_advisors` security shows nothing new.
- [ ] Commit.

### Task 2: Phone schema, types, rows, sync

**Files:** Modify `src/data/db/schema.ts` (new `MIGRATIONS` entry), `src/data/types.ts`, `src/data/db/rows.ts`, `src/data/db/repository.ts` (`Table`, `TABLES`, `COLUMNS`, read and write of `serviceAddons`), `src/data/db/retention.ts`, `src/data/demo.ts` (compiles); Create `src/data/addons.ts`; Tests `src/data/db/__tests__/rows.test.ts`, `cloudSchema.test.ts` (must pass unchanged), Create `src/data/__tests__/addons.test.ts`.

**Produces:** `DailyBreak` gains `weekday: Weekday`. `ServiceAddon = { id: string; serviceId: string; name: string; durationMin: number | null; priceKop: number | null; hidden: boolean }`. `AddonPick = { id: string; name: string; minutes: number | null; priceKop: number | null }`. `Appointment.addons: readonly AddonPick[]`. `ClinicState.serviceAddons: readonly ServiceAddon[]`. In `src/data/addons.ts`: `parseAddonPicks(text: string): AddonPick[]` (throws `Error` naming the bad field), `pickOf(addon: ServiceAddon): AddonPick`, `addonMinutes(picks: readonly AddonPick[]): number`, `addonPriceKop(picks: readonly AddonPick[]): number`.

- [ ] Tests: `parseAddonPicks` round-trips a list; `parseAddonPicks throws on a malformed list` (`'{}'`, `'[{"id":"a"}]'`); sums treat `null` as 0; `rows.test.ts` maps `weekday` and `addons` both ways.
- [ ] Run: `npx jest src/data` fails.
- [ ] Implement. The local migration adds `weekday INTEGER` to `daily_breaks` by rebuilding the table, deletes its rows and their `outbox` rows, drops the local unique index, adds `service_addons` and `appointments.addons TEXT NOT NULL DEFAULT '[]'`, and sets the `sync_state` last-version value to `'0'` so the next pull reads everything.
- [ ] Run `npx jest src/data`: pass, including `cloudSchema.test.ts`.
- [ ] Commit.

### Task 3: Free time with breaks per weekday

**Files:** Modify `src/features/booking/slots.ts` (`busyOf`), `src/features/day/dayView.ts`, `src/features/settings/conflicts.ts` if it reads breaks; Test `src/features/booking/__tests__/slots.test.ts`, `src/features/settings/__tests__/conflicts.test.ts`.

**Consumes:** `DailyBreak.weekday`, `isoWeekdayOf(day)` (`src/format/date`).

- [ ] Tests: two breaks on a Monday are both busy on Mondays and absent on Tuesday; `free time resumes at a break's end` (a 30-min service with a break 11:00–11:30 offers 11:30); `conflictsOf` returns a visit a new Tuesday break covers and not one on Wednesday.
- [ ] Run: fail. Implement: `busyOf` filters breaks by `roomId` and `weekday === isoWeekdayOf(day)`. Run: pass.
- [ ] Commit.
