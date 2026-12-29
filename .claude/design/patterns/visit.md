# Visit card and move

The screens under `src/app/visit/[id]/` (5.1–5.5, 6.1–6.3). The move draft
lives in `MoveDraftProvider` (`src/features/move/draft.tsx`); data changes in
`src/data/store.tsx` (`move`, `cancel`, `restore`, `updatePatient`), built in
`src/data/changes.ts`.

## Order on the card (5.1)

1. `ScreenHeader` «Запис»; a `warning` `Banner` «Запис скасовано» if it is.
2. A `Card` with the time and date, a `RoomChip` under them.
3. A `Card` with `NameRow size="large"` («Змінити ім’я чи номер») and the phone.
4. `ButtonRow`: «Подзвонити» `primary` `large`, «Перенести» `primaryOutline`.
5. «Додати доповнення» / «Змінити доповнення» `soft` `large` for an active visit whose procedure has
   add-ons (or that has some), past or came visits too.
6. «Сьогодні: пацієнт прийшов?» once the visit has started: «Прийшов» and «Не прийшов» as on
   the day, then the day's `MarkPill` («Прийшов ▾») that opens `MarkSheet`.
7. «Скасувати запис» `dangerSoft`, asking in a `BottomSheet`; where move and cancel are not
   offered, a `DisabledReason` line says why (a past day, or marked «Прийшов»).

## Rules

- Every name on the day, in past visits and in the reminders opens the card
  (`NameRow onOpen`); «Перенести ›» in the reminders opens step 1 of the move
  directly. A reminder mark («Підтвердив ▾», «Не взяв слухавку ▾» in the
  `warning` tone) opens `ReminderSheet`, which can take it off.
- Move and cancel only for an active visit of today or later that she has
  not marked «Прийшов».
- A move is the booking steps in two: `ServicePicker mode="one"`, then the
  day with `FreeTimes`; a full day offers «Найближче вільне». «Інший час
  вручну…» opens `manual.tsx`, the booking's `ManualTimeScreen` with the same
  warnings, and saves the move from there.
- A move resets the reminder and the mark; the visit takes the new
  procedure's room, length and price, plus the add-ons ticked on step 1.
- Add-ons (`addons.tsx`) are `CheckOption` rows, «Стане: N хв · ціна» over
  «Зберегти». A future visit whose added time would run into another visit of
  the room, the same person's other procedure, a break, closed time or the day's end asks in a
  `BottomSheet`: «Перенести на інший час» (step 2 of
  the move with these add-ons), «Зберегти все одно», «Повернутись».
- After a move, a cancel or an add-on change the app goes back to the visit's old day and
  shows `UndoToast` (`ui/toast.md`). A card opened from booking step 1 goes back
  to that step, with the booking as it was (`useLeaveVisit`).
- A move or add-ons screen of a visit that can no longer be changed (a sync
  cancelled it, its day went by while open) renders `DismissTo`
  (`src/features/navigation/DismissTo.tsx`): back to the card under it, never
  a second card, with the reason said only from the screen in front
  («Запис скасовано.», «Запис уже не можна перенести.»). A screen whose
  subject leaves a list calls `useDismissWhen` (same folder) instead.
- A patient edit says where it lands with an `info` `Banner` and saves with
  the `Check` icon (only the save button carries it).
