# Toast

Default for new code: **UndoToast** (`src/ui/UndoToast.tsx`), shown through
`useUndo()` (`src/data/undo.tsx`), never placed by a screen. UI kit: `/dev/ui-kit`, section "UndoToast".

## Use

```tsx
const { offerUndo } = useUndo();
const previous = await data.move(id, to);
offerUndo({
  text: `${surnameOf(patient.name)} перенесено на`,
  detail: `${formatShortDate(day)}, ${time}`,
  undo: () => data.restore(previous),
});
router.dismissTo({ pathname: '/', params: { date: oldDay } });
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| UndoToast | `src/ui/UndoToast.tsx` | `text`, `detail` (bold line or `null`), `seconds`, `onUndo`, `onEnd` | the dark "Відмінити" toast after a change that can be taken back: a move, a cancel (5.5, 6.2), a settings change, a reminder mark |

## Usage rules

| Case | Rule |
| ---- | ---- |
| showing it | `offerUndo` of `useUndo()`, taken away by the next change of the data; `app/_layout.tsx` draws it over every screen, `key` per offer |
| where | above the tab bar on the tabs, above the system inset elsewhere, and above a screen's `BottomBar`, which reports its height (`src/ui/toastPlacement.ts`, `src/ui/toastArea.tsx`) |
| the list under it | a screen's scroll is a `ToastScrollView` (`src/features/undo/ToastScroll.tsx`) in place of a bare `ScrollView`; a FlashList takes `ToastSpacer` as its `ListFooterComponent`. Both leave room only while the toast shows. Older screens still add `useToastSpace()` to their bottom padding |
| how long | `UNDO_TOAST_SEC` (10, specification minimum) or Android's longer "Time to take action"; the bar runs even with animations off |
| TalkBack | the toast announces its two lines as it appears |
| the next change | any change of the data clears the offer (`commit` in `src/data/store.tsx`) |
| text | the surname only (`surnameOf`); words as in the prototype |
| a line wraps (large font) | the toast measures it and puts "Відмінити" under the text |

## Don't

- A toast for something she must read before going on: that is a `Banner`.
- A toast with no way back: a change that cannot be undone asks in a `BottomSheet` first.
