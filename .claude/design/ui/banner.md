# Banner

Default for new code: **Banner** (`src/ui/Banner.tsx`). UI kit: `/dev/ui-kit`,
section "Banner".

## Use

```tsx
<Banner tone="call">
  <Text weight="bold" color="primaryText">Зараз на лінії · 01:24</Text>
  <Text color="primaryText">Номер узято з поточного дзвінка</Text>
</Banner>
<Banner tone="warning">
  <Text color="warningText"><Text weight="bold" color="warningText">Уже є запис на сьогодні</Text>: …</Text>
</Banner>
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| Banner | `src/ui/Banner.tsx` | `tone`: `call` (green dot) · `repeat` (circular arrow) · `saved` (cloud with a check) · `warning` (triangle) · `danger` (red, triangle) · `info` (soft teal, no icon); `icon`: a lucide icon in place of the tone's own; children = text lines | a tinted block at the top of a step |

## Usage rules

| Role | Rule |
| ---- | ---- |
| where a number came from | `call`, at the top of step 1 |
| the person came from search ("Повторний запис") | `repeat`, at the top of step 1 (8.2) |
| something to check before going on (repeat, overlap, time gone) | `warning`, above what it is about |
| everything is in the cloud (12.1) | `saved` |
| what a change will touch ("Зміни з’являться в усіх записах цієї людини.") | `info`, under the fields |
| no internet for the first sign-in (13.2) | `warning` with `icon={Cloud}`, under the text of the sign-in screen |
| something that stops the way on: an account without access (13.3) | `danger` with `icon={Lock}`, same place |

## Don't

- A `Card` tinted by hand for a notice; a toast for something she must read
  before going on.
