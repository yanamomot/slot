# Tokens — colour roles and sizes

Source: `src/theme/tokens.ts`. Two palettes with the same names; read through
`colors` from `useTheme()`. Literal colours anywhere else in `src/` fail ESLint.
Text pairs are at least 4.5:1, icons and input borders at least 3:1, both
themes — `src/theme/__tests__/contrast.test.ts` checks them.

## Colour roles

| Role | Token | Notes |
| ---- | ----- | ----- |
| screen background | `bg` | |
| card / sheet | `surface`; second background `surfaceMuted` | |
| text / secondary text | `text` / `textMuted` | `textMuted` is the only secondary colour |
| border / input border | `border` / `borderInput` | |
| disabled (non-interactive only) | `disabled` | the one allowed low-contrast colour |
| primary button / selected | `primary` + `onPrimary` | same in both themes |
| teal text, links / selected ring | `primaryText` / `primaryRing` | lighter in dark |
| soft button, selected chip | `primarySoft` + `primaryText`, `primaryBorder` | small areas only |
| line under a name link (NameRow) | `linkLine` | light = prototype #9CCBC4; dark brighter, the dark prototype has none |
| toast, one-time hint | `inverseSurface` + `onInverse`, `inverseAccent` | |
| danger (cancel, errors) | `danger`, `dangerText`, `dangerSoft`, `dangerBorder` | |
| warning, "did not answer" | `warningSoft`, `warningBorder`, `warningText` | |
| success ("on the line") | `success`, `successSoft`, `successHalo` | `success` on `successSoft` only for icons; `successHalo` is the ring round the dot, decorative |
| sheet backdrop | `scrim`; under a one-time hint `hintScrim` | the screen under a hint stays readable |
| a finger on a control | `overlays.pressed`, `pressedOnFill` on a strong fill | laid over it by `Tappable`; darker in light, lighter in dark. In `src/theme/overlays.ts`, not `tokens.ts`: `app.config.ts` imports `tokens.ts`, so any change there needs a new APK |

Room colours are data: `roomColors[key]` gives `dot`, `chipBg`, `chipText`
for the six keys, the only room colours: there is no "Інший колір…" (decided 24.12).
`contrast.test.ts` checks text 4.5:1 on its chip and the dot 3:1.

Accent covers at most ~10 % of a screen: large backgrounds stay neutral, teal
only on what is tappable. Depth comes from 1 px borders; one soft `shadow`.

## Sizes

| Kind | Tokens |
| ---- | ------ |
| font size | `caption` 16 · `body` 18 · `emphasis` 20 · `title` 24 · `time` 28 |
| weight | 400 text · 600 buttons, names, labels · 700 only times and screen titles |
| line height | multiplier: `tight` 1.2 (titles, times), `body` 1.5 |
| spacing | 4 · 8 · 12 · 16 · 24 · 32, lines 1–2 |
| radius | 4 · 8 · 12 · 16 · 24 (sheet top) · full |
| letter spacing | `letterSpacing.caps` 0.04 em, short all-caps labels ("ЗАРАЗ"): `size × value` |
| height | `control` 52 · `controlCompact` 44 (round call button, 52 touch area via `hitSlop`) · `controlLarge` 60 · `tabBar` 60 · `dayCell` 60 · `doneMark` 96 (the round check of "Записано!") |
| icon | `iconSmall` 20 beside 16–18 px text · `icon` 24 in buttons, headers, tabs · `strokeBold` 3 (a check in a small filled circle) |
| one-off marks | `roomDot` 14 (room colour in settings) · `swatch` 40 (colour to pick) · `appMark` 64 and `appMarkIcon` 34 (sign-in) · `hintArrow` 18 |
| touch area | `minHitArea` 52 everywhere |
