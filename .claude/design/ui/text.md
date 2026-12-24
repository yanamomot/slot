# Text

Default for new code: **Text** (`src/ui/Text.tsx`). UI kit: `/dev/ui-kit`,
section "Text".

## Use

```tsx
<Text variant="title">Налаштування</Text>
<Text color="textMuted">Сьогодні · 9 записів</Text>
<Text variant="caption" weight="bold" color="primaryText">Календар</Text>
```

## Blocks

| Block | Path | How to get it | API that matters | Role |
| ----- | ---- | ------------- | ---------------- | ---- |
| Text | `src/ui/Text.tsx` | import | `variant`: `caption` · `body` · `emphasis` · `title` · `time`; `weight`: `regular` · `semibold` · `bold`; `color`: any colour token | every text |

## Usage rules

| Role | Rule |
| ---- | ---- |
| default weight | `caption` and `body` regular, `emphasis` semibold, `title` and `time` bold |
| line height | `caption`, `body`: body (1.5); `emphasis`, `title`, `time`: tight (1.2) |
| colour | a role from `design/tokens.md`; room chip text is the one case passed as `style` (the room's `chipText` from `roomColors`) |

## Don't

- The bare React Native `Text`, or a `fontSize` / `fontFamily` in `style`.
