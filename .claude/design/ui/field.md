# Field, choice, wheel

Default for new code: **TextField** for any typed value, **SearchField** for
a search box, **RadioOption** for
one answer of a short list, **CheckOption** for answers picked together, **Wheel** for a value picked from a fixed list
(hours, minutes). UI kit: `/dev/ui-kit`, sections "TextField", "SearchField",
"RadioOption", "CheckOption", "Wheel", "DayBreaks, CopyDaySheet",
"ServiceAddons, ServiceRow".

## Use

```tsx
<TextField label="Пацієнт" value={name} onChangeText={setName} note={known ? '✓ Уже є в записах' : undefined} />
<TextField label="Номер телефону" phone prefilled value={phone} onChangeText={setPhone} error={phoneError} />
<View accessibilityRole="radiogroup">
  <RadioOption label="Коваль Ірина" selected={id === a} onPress={() => pick(a)} />
  <RadioOption label="Інша людина" hint="Ввести нове ім’я" selected={id === null} onPress={() => pick(null)} />
</View>
<Wheel values={HOURS} value={hour} onChange={setHour} accessibilityLabel="Година" />
<SearchField value={text} onChangeText={setText} placeholder="Прізвище або номер" accessibilityLabel="Прізвище або телефон" autoFocus />
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| TextField | `src/ui/TextField.tsx` | `label`, `accessibilityLabel` (when the label repeats another field's), `phone` (big digits, keypad, only digits and «+» from the keys, stops at a whole number, shows the rest of «0__ ___ __ __» while typing; no placeholder), `numeric` (digits keypad, only digits from the keys; give it a `maxLength`), `capitalize` (`words` · `sentences`), `prefilled` (grey until focus), `note` (teal), `error` (red, replaces the note) | every typed value |
| SearchField | `src/ui/SearchField.tsx` | `value`, `onChangeText`, `placeholder`, `accessibilityLabel`, `autoFocus`; "×" clears and keeps the keyboard | the search box (8.1) |
| RadioOption | `src/ui/RadioOption.tsx` | `label`, `hint`, `selected`, `onPress` | one answer; the options go in a `radiogroup` |
| CheckOption | `src/ui/CheckOption.tsx` | `label`, `hint`, `checked`, `onPress`, `disabled` (muted, no tap), `accessibilityLabel` (full name for a short label) | several answers at once: what and where to copy a day (10.2); in a `Grid` for short labels |
| Wheel | `src/ui/Wheel.tsx` | `values`, `value`, `onChange`, `accessibilityLabel`; rows `size.control` (52, the touch area of a tapped row), taller with a large system font (`useWheelRow`), 2 around the picked one; TalkBack sees one adjustable element | hours and minutes of "Інший час" |
| WheelCard | `src/ui/WheelCard.tsx` | children = wheels and their units; `ClockWheels` already has one | the card with the band behind the picked row (4.2, 9.2) |
| ClockWheels | `src/ui/ClockWheels.tsx` | `value` "HH:MM", `onChange`; `CLOCK_HOURS`, `CLOCK_MINUTES` | a clock time on two wheels, drawn in its own WheelCard: never wrap it in another |
| TimeBox | `src/features/settings/TimeBox.tsx` | `time`, `accessibilityLabel` ("Пн з: 08:00"), `invalid`, `onPress` | a time in settings that opens a TimeSheet (10.2, 11.1) |
| DayBreaks | `src/features/settings/DayBreaks.tsx` | `dayName`, `breaks`, `faults` (per break), `onEdit`, `onRemove` | the breaks of one day on "Години роботи"; nothing for none |
| CopyDaySheet | `src/features/settings/CopyDaySheet.tsx` | `visible`, `draft`, `from`, `onCopy(to, what)`, `onClose` | copy one day's hours and/or breaks to other days (10.2) |
| ServiceAddons | `src/features/settings/ServiceAddons.tsx` | `addons` (drafts), `onChange(index, draft)`, `onAdd`, `onRemove` | a procedure's add-ons on its settings screen: a card each with name, minutes, price, "Прибрати"; "+ Доповнення" |
| TimeSheet | `src/features/settings/TimeSheet.tsx` | `visible`, `title`, `value`, `onChange`, `onClose` | ClockWheels in a BottomSheet with "Готово" |

## Usage rules

| Role | Rule |
| ---- | ---- |
| a value the app filled in (number of a call) | `prefilled` |
| a check that passed | `note`; a problem: `error` |
| wheel minutes | step `WHEEL_STEP_MIN` from `src/config.ts` |
| a picked, focused or wrong control | `ring(strong, color, idle)` from `src/ui/ring.ts`: the border stays 1 px and the stronger ring is an outline outside it, so nothing inside moves |
| keys a field does not take | the native filter (`modules/input-filter`) through `TextField`, so a key is never drawn and then dropped; JS still tidies a paste |

## Don't

- A bare `TextInput`, or a hand-made radio or tick from `Pressable` + a shape.
- A border width that changes with the state (`selected ? 2 : 1`): the content jumps; use `ring`.
- A filtered field (`phone`, `numeric`) without a number for `maxLength`: React Native's `setMaxLength` fails when it goes from none to a number beside another filter.
