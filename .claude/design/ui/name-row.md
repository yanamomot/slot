# Name row

Default for new code: **NameRow** (`src/ui/NameRow.tsx`). UI kit:
`/dev/ui-kit`, sections "NameRow" and "Long text".

## Use

```tsx
<NameRow name={patient.name} action={<Button label="Перенести ›" variant="soft" onPress={onMove} />} />
<NameRow name={patient.name} onOpen={() => router.push({ pathname: '/visit/[id]', params: { id } })} action={call} />
<NameRow name={patient.name} size="large" action={<Button label="Змінити" variant="soft" onPress={onEdit} />} />
```

## Blocks

| Block | Path | API that matters | Role |
| ----- | ---- | ---------------- | ---- |
| NameRow | `src/ui/NameRow.tsx` | `name`, `action` (a button or a status), `onOpen` (the name links to the visit card), `size`: `regular` · `large` | a person's name with one action beside it |

## Usage rules

| Case | Rule |
| ---- | ---- |
| name fits by words | the action stays beside it, the name wraps by words |
| a word of the name would break | the row notices it (`onTextLayout`) and puts the action under the name |
| the name opens the visit card | `onOpen`: a 52 touch area, hint «Відкриває запис» (day, past visits); underlined by a `linkLine` line of its own under each text line, 4 below the baseline (Android's `textDecorationLine` sits on the letters and cannot move) |
| the person a screen is about | `size="large"` (visit card 5.1) |
| round call button beside a name | NameRow too (`TimeGroupCard`): the button stays on the right unless a word of the name would break |

## Don't

- `textDecorationLine: 'underline'` on a link name: on Android it touches
  the letters; NameRow draws the line itself.
- A name row of your own with `flex: 1` or a `minWidth`: a long surname
  breaks inside the word.
