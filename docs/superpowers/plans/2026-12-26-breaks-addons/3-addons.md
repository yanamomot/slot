# Tasks 6–8: add-ons in settings, booking and on a visit

### Task 6: Add-ons in a service's settings

**Files:** Modify `src/features/settings/service.ts`, `src/app/clinic/service/[id].tsx`, `src/features/settings/ServiceRow.tsx` (shows the count of add-ons); Create `src/features/settings/AddonRow.tsx`, `src/app/clinic/service/addon.tsx` (the add-on form, a route under the service, draft kept with the service draft); Test `src/features/settings/__tests__/service.test.ts`.

**Produces:** `withAddons(clinic: ClinicState, serviceId: string, addons: readonly ServiceAddon[]): ClinicState`: hides an add-on that any visit has, deletes one no visit has (the rule `withService` uses for services). `withLengthForBooked` keeps each visit's add-on minutes: `durationMin = service.durationMin + addonMinutes(item.addons)`.

- [ ] Tests: `withAddons` hides a used add-on and drops an unused one; `withLengthForBooked` adds the visit's add-on minutes; `an add-on without minutes or price changes nothing` (totals equal the service's).
- [ ] Run: fail. Implement. Run: pass. Commit.
- [ ] Build the screens: the add-on list on the service screen ("+ Доповнення"), `AddonRow` (name, "+N хв", "+N грн" when set), the form (name required, minutes and price optional, remove). UI kit cards.
- [ ] Screenshots (service with three add-ons, one without price; the form; light, dark, largest font). Show Yana; apply; wait for OK. Checks; commit.

### Task 7: Add-ons on booking step 2

**Files:** Modify `src/features/booking/draft.tsx` (`addonIds: Readonly<Record<string, readonly string[]>>`, `toggleAddon(serviceId: string, addonId: string): void`; unpicking a service drops its entry), `src/features/booking/ServicePicker.tsx`, `ServiceOption.tsx`, `src/features/booking/timeStep.ts` (length per service = service + its ticked add-ons), `src/data/store.tsx` (`BookingItem` gains `addons: readonly AddonPick[]`; the saved visit gets the snapshot and totals), `src/features/booking/done.ts`, `src/app/book/[day]/done.tsx`; Create `src/format/addons.ts` with `serviceLabel(serviceName: string, picks: readonly AddonPick[]): string` ("Гастроскопія + біопсія, наркоз"); Tests `timeStep.test.ts`, `done.test.ts`, Create `src/format/__tests__/addons.test.ts`.

- [ ] Tests: step 3 searches with service + ticked minutes; a saved booking carries the snapshot in pick order and the summed price; `serviceLabel` with zero, one and two picks.
- [ ] Run: fail. Implement logic. Run: pass. Commit.
- [ ] UI: under a picked `ServiceOption`, its visible add-ons as tick rows; the option shows the total length and price. Use `serviceLabel` on "Записано!", the visit card, the day row, the reminder row.
- [ ] Screenshots (step 2 with a picked service and two ticks; a long name; a card; light, dark, largest font). Show Yana; apply; OK. Checks; commit.

### Task 8: Changing add-ons on a visit

**Files:** Modify `src/data/visit.ts`, `src/data/store.tsx`, `src/app/visit/[id]/index.tsx`, `src/app/visit/[id]/service.tsx` (a new procedure clears add-ons, its add-ons can be ticked there); Create `src/app/visit/[id]/addons.tsx`, `src/features/visit/addonsChange.ts`; Tests `src/data/__tests__/visit.test.ts` (create if missing), Create `src/features/visit/__tests__/addonsChange.test.ts`.

**Produces:** `withAddonPicks(appointment: Appointment, picks: readonly AddonPick[]): Appointment` (totals = base + picks; base = totals − old picks). `movedVisit(appointment, service, startsAt, picks: readonly AddonPick[])` adds the picks' minutes and price. `addonsChangeOutcome(data: ScheduleData, appointment: Appointment, next: Appointment, now: string): 'save' | 'doesNotFit'` (`'save'` for attended or past visits without a fit check). Store action `changeAddons(appointmentId: string, picks: readonly AddonPick[]): void` (one row write).

- [ ] Tests: base survives two changes in a row; `a hidden add-on stays on the visit that has it`; attended and past visits give `'save'` even when overlapping; a future visit that now overlaps the next gives `'doesNotFit'`; cancelled visits cannot change.
- [ ] Run: fail. Implement. Run: pass. Commit.
- [ ] UI: the action on the visit card for every non-cancelled visit; the ticks screen; for `'doesNotFit'`, a message with "move" (the move flow with the new length) and "save anyway".
- [ ] Screenshots (ticks screen; the does-not-fit message; light, dark, largest font). Show Yana; apply; OK. Checks; commit.
