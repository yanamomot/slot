# Hint

Default for new code: **Hint** (`src/ui/Hint.tsx`) with `useHint` (`src/features/hints/useHint.ts`). UI kit:
`/dev/ui-kit`, section "Hint".

## Use

```tsx
const target = useRef<ViewInstance>(null);
const hint = useHint('day', ready);
<View ref={target} collapsable={false}>…the button…</View>
<Hint visible={hint.visible} target={target} title="…" body="…" onDismiss={hint.dismiss} />
```

## Blocks

| Block | Path              | API that matters                                  | Role                                                    |
| ----- | ----------------- | ------------------------------------------------- | ------------------------------------------------------- |
| Hint  | `src/ui/Hint.tsx` | `visible`, `target`, `title`, `body`, `onDismiss` | a one-time note with an arrow at one button (14.1–14.3) |

## Usage rules

| Case      | Rule                                                                            |
| --------- | ------------------------------------------------------------------------------- |
| how often | once per key of `useHint`; a new hint adds its key to `HintKey` and `HINT_KEYS` |
| closing   | only "Зрозуміло" and the system Back                                            |
| target    | its wrapper needs `collapsable={false}`, or Android cannot measure it           |

## Don't

- A hint for something she must read every time: that is a `Banner`.
