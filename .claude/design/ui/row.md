# Row with an icon

Default for new code: **NavRow** for a row that opens another screen;
**IconCircle** for an icon on a round tinted spot beside a two-line row or
above an empty state. UI kit: `/dev/ui-kit`, section "NavRow, IconCircle".

## Use

```tsx
<Card>
  <NavRow icon={Lock} title="Закрити день або час" detail="Вихідний, відпустка, свято" onPress={openClose} />
  <NavRow icon={User} title="Акаунт" detail={email} onPress={openAccount} />
</Card>
<IconCircle icon={Clock} />
<IconCircle icon={Calendar} size="large" />
<IconCircle icon={MissedCall} color="dangerText" background="dangerSoft" />
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| NavRow | `src/ui/NavRow.tsx` | `icon`, `title`, `detail`, `onPress`; chevron at the end | a way into another screen (9.1); several go in one `Card` |
| IconCircle | `src/ui/IconCircle.tsx` | `icon`; `size`: `compact` 44 · `large` 60; `color`, `background` (colour roles, default teal on `primarySoft`) | decorative; a call (3.1), a permission (1.2), an empty day (2.1) |

## Usage rules

| Role | Rule |
| ---- | ---- |
| a row that opens a screen | `NavRow`, never a `Button` with a chevron |
| the icon of a row | `IconCircle` `compact` before the text column |

## Don't

- A `View` with `radius.full` and a tint drawn by hand around an icon.
