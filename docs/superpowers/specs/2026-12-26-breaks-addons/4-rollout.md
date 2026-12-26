# 4. Rollout, tests, open texts

## Order of work

1. Cloud migration (breaks weekday, `service_addons`, `appointments.addons`), tested on slot-test with `supabase/tests` (RLS for the new table, the jsonb check, the break conversion).
2. Phone migration, types, repository, sync, retention.
3. Free-time logic and conflicts (unit tests first: several breaks a day, breaks on one weekday only, add-on minutes in the length, a changed add-on that no longer fits).
4. Settings screens, then booking, the visit card and changing add-ons.
5. Demo data and `reset-test-to-demo.sql` get breaks on different weekdays and a service with add-ons; Maestro flows that touch step 2 or breaks are updated, and one new flow books with an add-on and changes it on the visit (business logic).
6. `docs/tz` updated (03-data, 04-schedule, rows 2.3, 5.x, 10.x, 08-messages) in the same change.

## Shipping

- `supabase db push` to slot-test, the app checked there, then `db push` to slot-prod (dry run first), then `npm run update:preview`, a check on a test phone, then `npm run update:production`.
- The production phone has no data yet, so no real visits are migrated. The update needs no new APK.

## Texts for Yana to approve

"+ Перерва"; the copy action and its sheet (title, ticks, button); the hours summary with breaks; "+ Доповнення"; the add-on form (title, field names, remove, the hint that minutes and price may stay empty); how a procedure with add-ons reads on cards; the visit action to change add-ons; the message when the new length does not fit; any invalid-break message.

## Left to the builder

Component split, names, the exact default break placement rule within the day, and test structure, following the project's conventions.
