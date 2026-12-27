# Tasks 9–10: demo data, e2e, docs and rollout

### Task 9: Demo data, Maestro, specification

**Files:** Modify `src/data/demo.ts`, `supabase/scripts/reset-test-to-demo.sql`, `.maestro/*.yaml` that step 2 or breaks changed; Create `.maestro/addons.yaml` (made as `book-addons.yaml`, `visit-addons.yaml` and `service-addons.yaml`); Modify `docs/tz/03-data.md`, `docs/tz/04-schedule.md`, `docs/tz/05-screens-rows-01-07.md`, `docs/tz/05-screens-rows-08-14.md`, `docs/tz/08-messages.md` (git-ignored; the approved texts go here verbatim).

- [ ] Demo: one room with two breaks on Monday and one on Friday; "Гастроскопія" with two add-ons (one with minutes and price, one with price only). Flows still start on the demo day (`common/launch.yaml`) and their counts are updated where the demo changed.
- [ ] `addons.yaml` (business logic): book a procedure with an add-on, check the card shows it and the total length; change the add-ons on the visit, check the new total.
- [ ] `npm run e2e` with `.runs/cloud503/noupdate` present: all flows pass.
- [ ] Update the `docs/tz` parts so they describe the new model and screens (each file stays ≤ 80 lines; split if needed). Commit the repo files.

### Task 10: Review and rollout

- [ ] Code review of the whole change (pr-review-toolkit code-reviewer, silent-failure-hunter, type-design-analyzer; cheap models, at most 2–3 at a time); fix findings; checks green; commit.
- [ ] `npx expo-updates fingerprint:generate` equals build 4's fingerprint (expo.dev build page); if not, stop and tell Yana a new APK is needed.
- [ ] slot-prod: Yana runs `npx supabase db push --dry-run --remote=<slot-prod URL>` then without `--dry-run` (password stays in her Terminal); then `npx supabase db query --read-only -f .runs/prod/check.sql` shows `service_addons` with RLS and the policy count from slot-test.
- [ ] `npm run update:preview`; check on the emulator with a preview build; then, with Yana's OK, `npm run update:production`.
- [ ] Yana fills the clinic's rooms, hours, breaks, services and add-ons on the clinic phone; the plan of step 6 continues (phone settings for HyperOS).
