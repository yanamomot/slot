# Chip

Procedure: **RoomChip** (`src/ui/RoomChip.tsx`); filter option:
**FilterChip** (`src/ui/FilterChip.tsx`). UI kit: `/dev/ui-kit`, sections
"Card, RoomChip" and "FilterChip".

## Use

```tsx
<RoomChip label={joinWithDots(service.name, formatMinutes(minutes))} color={room.color} />
<ScrollView horizontal accessibilityRole="radiogroup">
  <FilterChip label="Усі" selected={filter === null} onPress={() => setFilter(null)} />
</ScrollView>
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| RoomChip | `src/ui/RoomChip.tsx` | `label`, `color` (room key) | a procedure in its room's colour; a long name wraps by words and the pill becomes a block with the medium radius (`radius` token `md`) |
| FilterChip | `src/ui/FilterChip.tsx` | `label`, `selected`, `onPress`, `checkWhenSelected` (a check before the label: a choice that is saved, 9.2, 11.1) | one option of a filter row |

## Usage rules

| Role | Rule |
| ---- | ---- |
| place | RoomChip on its own row under the name, never beside another element; on "Записано!" it follows the time in a wrapping row (Яна, 2026-12-23) |
| text | the full service name, never cut or shortened; parts joined with `joinWithDots` |

## Don't

- `numberOfLines` on a chip, or a chip inside a row with a button.
