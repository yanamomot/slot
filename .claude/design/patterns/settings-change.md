# A settings change that moves visits

The screens under `src/app/clinic/` (9.2–9.7, 10.1–10.8, 11.1–11.7) and the
Account screen (12.1, 12.2). Rows 1.1 and 1.2 (`login.tsx`, `onboarding.tsx`)
follow the same layout: a `ScrollView`, then a `BottomBar` with one action.

## Flow

1. The editor keeps its own draft (`RoomDraftProvider`, `CloseDraftProvider`)
   and on save builds a `ClinicChange` (`src/data/clinicChange.ts`): the
   difference, applied to the data as it is at that moment.
2. It always asks first in a `BottomSheet`: the visits in the way go in
   `AffectedVisits`, what the change touches in a `SheetBox`.
3. `conflictsOf(data.clinic, after, now)` finds the visits that no longer fit;
   `useChange().start(change, now)` gives each the nearest free time and the
   editor pushes `/clinic/conflicts` (10.6, 11.4).
4. «Інший час» opens `/clinic/conflict-time` and its calendar; «Скасувати
   запис» marks the visit to be cancelled. A visit with no free time
   stays undecided («немає вільного часу», or «виберіть новий час» when the
   time she had picked went to another visit) and Save waits for her choice.
5. Save runs `changeClinic` once with the change and the moves, through
   `useClinicSave` (a second tap is ignored), then
   `/clinic/notify` lists whom to call; «Готово» or Back offers «Відмінити»
   and goes back to the list the change was started from. The list is kept
   on the phone (`features/settings/savedChange.ts`) until then, and a start
   of the app opens it again.
6. A change with nothing in the way saves at once. A closed time, a reopening
   and a new length for the booked visits offer «Відмінити» (`revertClinic`).

## Rules

- Ids (`newId`) are made only on save, never during render.
- A button that only opens the list of visits to move, saving nothing yet,
  says «Далі — вибрати новий час» (hours, closing time, a longer service).
- Hiding or showing saves only that flag: with something typed, its sheet
  says the typed changes go and the button says so («Приховати без цих
  змін», «Показати без цих змін»).
- Titles never decline a name: «Приховати послугу «X»?», «усі кабінети».
- A whole day closed for every room is a closed day (`isClosedDay`); a closed
  hour or one closed room leaves the day open.
- Sign-out clears the stack (`dismissAll`) before `replace('/login')`.
