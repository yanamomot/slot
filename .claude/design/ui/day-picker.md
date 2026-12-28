# Day picker

Default for new code: **WeekStrip** for a week under a screen title,
**MonthCalendar** for the "Вибрати день" screen. Both live in
`src/features/day/` and are used by the day screen and by booking step 3.
UI kit: `/dev/ui-kit`, section "WeekStrip, MonthCalendar".

## Use

```tsx
<WeekStrip day={day} today={today} isClosed={closed} pastDisabled onSelect={browse} onOpenCalendar={openCalendar} />
<MonthCalendar selected={day} today={today} isClosed={closed} pastDisabled onPick={pick} />
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| WeekStrip | `src/features/day/WeekStrip.tsx` | `day`, `today`, `isClosed`, `pastDisabled`, `onSelect`, `onOpenCalendar` | the week of the shown day, with "Вибрати день" |
| MonthCalendar | `src/features/day/MonthCalendar.tsx` | `selected`, `today`, `isClosed`, `pastDisabled`, `onPick` | a month to pick any day |

A whole "Вибрати день" screen is `DayPickerScreen`
(`src/features/day/DayPickerScreen.tsx`): the day view, booking and the move
each render it from their own `calendar` route and pass `pastDisabled` and
`onPick`; do not build another one.

## Usage rules

| Role | Rule |
| ---- | ---- |
| booking, a move | `pastDisabled`; `isClosed` per room from `hoursOf` |
| day view | past days open (7.4); closed days crossed out |
| touch area | month cells take half the gap on each side (`DayCell` `inset`): about 49 × 60 on a 390 phone, 45 × 60 on 360; 52 wide does not fit seven columns |

## Don't

- A date picker of the platform, or a grid of your own for days.
