# Grid of choices

Default for new code: **Grid** (`src/ui/Grid.tsx`) for rows of equal cells;
for procedures **ServicePicker**, for free times **FreeTimes** (both in
`src/features/booking/`, used by booking and the move). UI kit: `/dev/ui-kit`,
sections "ServicePicker (Grid)" and "FreeTimes (Grid)".

## Use

```tsx
<ServicePicker mode="several" selectedIds={draft.serviceIds} onPress={toggle} addonIds={draft.addonIds} onToggleAddon={toggleAddon} />
<ServicePicker mode="one" selectedIds={[serviceId]} currentId={visit.serviceId} onPress={chooseService} />
<FreeTimes day={day} times={free} selected={chosen} onPick={pick} />
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| Grid | `src/ui/Grid.tsx` | `items`, `columns`, `keyOf`, `renderItem`, `gap` (a space key), `renderAfterRow` (full width under a row: what belongs to one of its items) | equal cells in rows, a short last row filled |
| ServicePicker | `src/features/booking/ServicePicker.tsx` | `mode`: `several` (checkboxes) · `one` (radio); `selectedIds`; `currentId` («зараз»); `addonIds` + `onToggleAddon` (ticks of a picked procedure's add-ons right under its row, cards show the totals); `keptAddons` (those the visit already has) | the clinic's procedures by room, 2 a row |
| FreeTimes | `src/features/booking/FreeTimes.tsx` | `day`, `times`, `selected`, `onPick` | «Вільний час у …» and its times, 3 a row |
| NoFreeTimeCard | `src/features/booking/NoFreeTimeCard.tsx` | `day`, `roomName`, `reason`: `closed` · `too_long` · `passed` · `full` | in place of `FreeTimes` when a day has no free time (4.3, 5.3) |

## Usage rules

| Case | Rule |
| ---- | ---- |
| a procedure card is too narrow | a name over `SERVICE_NAME_MAX_LINES` lines or broken inside a word sends the grid to 1 column |
| the check mark | on the price line, so the name has the card's whole width |
| why cells are borderless | see `layout.md`, Grid |

## Don't

- `flexWrap` rows of bordered cards with `flex: 1`: Yoga leaves the border
  out of the basis, so the cells come out uneven.
