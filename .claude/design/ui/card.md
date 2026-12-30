# Card

Default for new code: **Card** (`src/ui/Card.tsx`). UI kit: `/dev/ui-kit`,
section "Card, RoomChip".

## Use

```tsx
<Card style={{ paddingVertical: space.md, paddingHorizontal: space.lg, gap: space.sm }}>
  …
</Card>
<Card highlighted>…</Card>
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| Card | `src/ui/Card.tsx` | `highlighted` (`radius.lg` and a `primaryRing` ring from `ring()`: the 1px border stays and the outline is drawn outside it, so nothing inside moves; the visit happening now); `style` for padding and gap only | a visit, a group of visits, a list |

## Usage rules

| Role | Rule |
| ---- | ---- |
| depth | 1 px `border` on `surface`; no shadow |
| visit card | time on the left, a column on the right: `NameRow`, then `RoomChip` at full width, then `ButtonRow` under the whole card |

## Don't

- A `View` with its own border and radius as a card.
