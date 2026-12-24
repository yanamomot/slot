# Visit card and move

The screens under `src/app/visit/[id]/` (5.1–5.5, 6.1–6.3). The move draft
lives in `MoveDraftProvider` (`src/features/move/draft.tsx`); data changes in
`src/data/store.tsx` (`move`, `cancel`, `restore`, `updatePatient`).

## Order on the card (5.1)

1. `ScreenHeader` «Запис»; a `warning` `Banner` «Запис скасовано» if it is.
2. A `Card` with the time and date, a `RoomChip` under them.
3. A `Card` with `NameRow size="large"` («Змінити») and the phone.
4. `ButtonRow`: «Подзвонити» `primary` `large`, «Перенести» `primaryOutline`.
5. «Сьогодні: пацієнт прийшов?» once the visit has started.
6. «Скасувати запис» `dangerSoft`, asking in a `BottomSheet`.

## Rules

- Every name on the day and in past visits opens the card (`NameRow onOpen`);
  «Перенести ›» in the reminders opens it too.
- Move and cancel only for an active visit of today or later that she has
  not marked «Прийшов».
- A move is the booking steps in two: `ServicePicker mode="one"`, then the
  day with `FreeTimes`; a full day offers «Найближче вільне». No manual time.
- A move resets the reminder and the mark; the visit takes the new
  procedure's room, length and price.
- After a move or a cancel the app goes back to the visit's old day and
  shows `UndoToast` (`ui/toast.md`).
- A patient edit says where it lands with an `info` `Banner` and saves with
  the `Check` icon (only the save button carries it).
