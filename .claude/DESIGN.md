# DESIGN.md — slot design profile (index)

Loaded in every session; details live in design/ — open only the files the
task needs. Rules are for new code.

Shared blocks live in `src/ui/` (and `src/features/day/` for the day picker,
`src/features/booking/` for the service and time grids).

## Basics

| Need                                                    | File                                     |
| ------------------------------------------------------- | ---------------------------------------- |
| The project: what it is, folders, commands, conventions | [design/project.md](design/project.md)   |
| Stack, the theme, how a block is made                   | [design/stack.md](design/stack.md)       |
| Colour roles, sizes, type                               | [design/tokens.md](design/tokens.md)     |
| How to run and check UI, themes, font scale             | [design/showcase.md](design/showcase.md) |
| Record of the last skill run                            | [design/audit.md](design/audit.md)       |
| Where things sit, long text and large fonts             | [design/layout.md](design/layout.md)     |

## Elements

| Element                     | Default block                                                                             | File                                               |
| --------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------- |
| text                        | `Text` (`src/ui/Text.tsx`)                                                                | [design/ui/text.md](design/ui/text.md)             |
| icon                        | Lucide icons, from `src/ui/icons.tsx`                                                     | [design/ui/icon.md](design/ui/icon.md)             |
| button                      | `Button`, `IconButton`, `ButtonRow`, `BottomBar`, `DisabledReason`                        | [design/ui/button.md](design/ui/button.md)         |
| card                        | `Card`                                                                                    | [design/ui/card.md](design/ui/card.md)             |
| chip                        | `RoomChip`, `FilterChip`                                                                  | [design/ui/chip.md](design/ui/chip.md)             |
| name with an action         | `NameRow`                                                                                 | [design/ui/name-row.md](design/ui/name-row.md)     |
| sheet, header, progress     | `BottomSheet`, `SheetBox`, `LeaveSheet`, `ScreenHeader`, `ProgressBar`, `StepProgress`    | [design/ui/sheet.md](design/ui/sheet.md)           |
| row with an icon            | `NavRow`, `IconCircle`                                                                    | [design/ui/row.md](design/ui/row.md)               |
| field, choice, time         | `TextField`, `SearchField`, `RadioOption`, `CheckOption`, `TimeInput`                       | [design/ui/field.md](design/ui/field.md)           |
| notice at the top of a step | `Banner`                                                                                  | [design/ui/banner.md](design/ui/banner.md)         |
| day picker                  | `WeekStrip`, `MonthCalendar`, `DayPickerScreen`                                           | [design/ui/day-picker.md](design/ui/day-picker.md) |
| grid of choices             | `Grid`, `ServicePicker`, `FreeTimes`                                                      | [design/ui/grid.md](design/ui/grid.md)             |
| one-time hint               | `Hint`                                                                                    | [design/ui/hint.md](design/ui/hint.md)             |
| toast with "Відмінити"      | `UndoToast`                                                                               | [design/ui/toast.md](design/ui/toast.md)           |

Under the blocks: `Tappable` (anything tapped), `ScreenStack` (every stack)
in [design/stack.md](design/stack.md); `ListGap` (space between FlashList
items).

## Patterns

| Pattern                                       | File                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| a booking step                                | [design/patterns/booking-step.md](design/patterns/booking-step.md)       |
| the visit card and a move                     | [design/patterns/visit.md](design/patterns/visit.md)                     |
| search                                        | [design/patterns/search.md](design/patterns/search.md)                   |
| settings, sign-in, a change that moves visits | [design/patterns/settings-change.md](design/patterns/settings-change.md) |

## Always

- Every colour, size, radius, gap and font value comes from `useTheme()`;
  no literal colours outside `src/theme/` (ESLint fails the build).
- New values are not invented: add a token to `src/theme/tokens.ts` and ask.
- Anything tappable has a touch area of at least `minHitArea` (52); a smaller
  visible element gets `hitSlop`.
- Check every screen in the light and the dark theme and with a large system
  font before calling it done.
- Keep this profile current in the same change; plain links, no @ imports.
