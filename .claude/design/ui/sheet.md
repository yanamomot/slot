# Bottom sheet, screen header, progress

UI kit: `/dev/ui-kit`, sections "ScreenHeader, BottomSheet, SheetBox" and "ProgressBar, StepProgress".

## Use

```tsx
<ScreenHeader title="Обдзвонити на завтра" subtitle={subtitle} onBack={router.back} />
<ProgressBar done={2} total={7} accessibilityLabel="Підтвердили" />
<BottomSheet visible={open} onClose={close} title="Пацієнт прийшов?" subtitle={details}>
  <Button label="Прийшов" size="large" onPress={onYes} />
  <Button label="Залишити як є" variant="muted" onPress={close} />
</BottomSheet>
<BottomSheet visible={open} onClose={close} title="Скасувати запис?">
  <SheetBox>…who, when, what…</SheetBox>
  <Button label="Так, скасувати" variant="danger" size="large" onPress={onCancel} />
  <Button label="Ні, залишити" variant="outline" size="large" onPress={close} />
</BottomSheet>
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| ScreenHeader | `src/ui/ScreenHeader.tsx` | `title`, `subtitle`, `onBack` | top of a screen opened from another one |
| BottomSheet | `src/ui/BottomSheet.tsx` | `visible`, `onClose`, `title`, `subtitle`, children = boxes, then actions from the main one down | every question and sharp action |
| SheetBox | `src/ui/SheetBox.tsx` | `tone`: `plain` (`bg`) · `warning` (`warningSoft`, border); children = text lines | what the action touches, between the title and the actions |
| LeaveSheet | `src/ui/LeaveSheet.tsx` | `visible`, `subtitle`, `onLeave`, `onStay`; with `useBackPress` | "Назад" on a form with unsaved changes asks first |
| AffectedVisits | `src/features/settings/AffectedVisits.tsx` | `visits`, `withWeekday`; shows `AFFECTED_VISITS_SHOWN`, counts the rest | "⚠ На цей час уже є записи" before a settings change (10.5, 11.3) |
| ProgressBar | `src/ui/ProgressBar.tsx` | `done`, `total`, `accessibilityLabel` | how much of a list is done |
| StepProgress | `src/ui/StepProgress.tsx` | `step` (1-based), `total` | segments under the header of a booking step |

## Usage rules

| Role | Rule |
| ---- | ---- |
| sheet actions | the main one first (`primary`, or `danger` for a sharp action), all `large`; the answer "Ні, …" `outline` `large` last (button.md) |
| sheet title | a question; who, when and what it touches go in a `SheetBox`; a one-line fact ("Нові години: …") in `subtitle` |
| a way out | a sheet that asks or edits has a button that changes nothing ("Не копіювати"), besides Back and the backdrop |
| a list in a sheet | capped, the rest counted, so the actions stay on screen at font ×1.3 |
| height | the sheet stops under the status bar; the title stays, everything under it scrolls |

## Don't

- A `Modal` or `Alert` of your own for a question.
