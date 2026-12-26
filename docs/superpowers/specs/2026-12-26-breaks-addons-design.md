# Design: breaks by weekday and service add-ons

Date: 2026-12-26. Status: draft, waiting for Yana's approval.

## Why

The clinic's real schedule does not fit the current model, and the administrator cannot start using the app until it does. Rooms have different breaks on different weekdays, often more than one a day. A procedure is often booked with extras (a biopsy, sedation) that add time, money or both. Without this, the free times the app offers are wrong and the price on a visit is wrong.

## Goals

- Each room has any number of breaks on each weekday, repeated every week; a filled day can be copied to other days.
- Each service has any number of add-ons. An add-on has a name and, optionally, extra minutes and an extra price.
- When booking, any add-ons of each picked procedure can be ticked; the free-time search uses the total length.
- Add-ons of an existing visit can be changed later.
- A visit keeps what was booked (names, minutes, prices) even if the add-on is renamed, repriced or removed later.

## Non-goals

- One-off breaks on a date: "Закрити час" already does that.
- Add-ons shared by several services: each service has its own list.
- Discounts, totals per day, reports.

## Anti-goals

- A change that can leave a visit half-updated after an offline sync (length not matching its add-ons).
- Free times that overlap a break, or a visit silently left inside a new break.

## Constraints

- Offline-first: the phone works without internet, writes go through the outbox, the cloud resolves by row version. No foreign keys on the phone.
- Shipped as an OTA update to the installed production build: no native change. The cloud migration goes to slot-test, then slot-prod (`supabase db push`) before the update.
- slot-prod has no reference data yet; slot-test has demo data (`src/data/demo.ts`, `supabase/scripts/reset-test-to-demo.sql`).
- User-facing texts are approved by Yana; new ones are proposed and wait for her.

## Approaches (picked: A)

- **A. Snapshot on the visit.** A new table `service_addons` is the catalogue; a visit stores the picked add-ons as a JSON list (name, minutes, price at booking time) in one new column, and its `duration_min` and `price_kop` stay the totals. One change of add-ons is one row write. Picked by Yana.
- **B. A join table `appointment_addons`.** Relational, but one change becomes several rows that may sync apart, plus another table in sync, RLS and retention.
- **C. Add-ons as child services.** Reuses the service screens, but add-ons would act like services (room, a tile on step 2), and a visit would still need A or B.
- Breaks: one sensible way, a `weekday` column on `daily_breaks` and no more one-per-room rule. Breaks inside the `working_hours` row were dropped: unlike every other table, and harder to check.

## Parts

1. [Breaks by weekday](2026-12-26-breaks-addons/1-breaks.md)
2. [Add-ons: data and sync](2026-12-26-breaks-addons/2-addons-data.md)
3. [Add-ons: screens](2026-12-26-breaks-addons/3-addons-screens.md)
4. [Rollout, tests, open texts](2026-12-26-breaks-addons/4-rollout.md)
