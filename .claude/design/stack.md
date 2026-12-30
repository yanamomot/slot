# Stack — how UI is built

- React Native views (`View`, `Text`, `ScrollView`; anything tapped is `Tappable` from `src/ui/Tappable.tsx`, a
  `Pressable` that shades itself while held, no ripple), styles as
  plain objects or `StyleSheet.create`; flexbox, column by default.
- React Compiler is on: no manual `useMemo` / `useCallback` / `memo` unless a
  measured need.
- Font: Inter 400 / 600 / 700 embedded at build time by the `expo-font`
  plugin in `app.json`; use `fontFamily: font.family` with `fontWeight`.
  A new weight needs a new entry there and a rebuild.

## Theme

- `src/theme/tokens.ts` — the approved tokens: `palettes.light|dark`
  (same names), `roomPalettes`, `font`, `space`, `radius`, `size`,
  `minHitArea`, `shadow`.
- `src/theme/theme.tsx` — `ThemeProvider` (in `src/app/_layout.tsx`),
  `useTheme()` returns
  `{ scheme, colors, roomColors, overlays, font, space, radius, size, minHitArea, shadow }`;
  `useThemePreference()` reads / sets
  `light | dark | system` (default `light`, kept in
  `expo-sqlite/kv-store`).
- The root layout sets the status bar style and the system background from
  the theme.
- Every `Stack` (`_layout.tsx` of the root and of a flow) is `ScreenStack`
  (`src/features/navigation/ScreenStack.tsx`): no native header, the theme's
  background; each screen draws its own `ScreenHeader` and holds its data
  while it leaves after a save. ESLint refuses a bare `<Stack>` in `src/app`.
- Every save button goes through `useSingleFlight('leave' | 'stay')`: a save
  that closes the screen is `'leave'`, so the screen does not flash the
  records it has just written.
- A change of the data is judged when it is written, not when she tapped
  (`GuardedChange` in `src/data/commit.ts` gets the data and the moment of
  the write): a save tried again after «Не вдалося зберегти» saves nothing
  if the time passed, was taken or the visit changed meanwhile.

## App identity: name, icon, splash

- The clinic's name and logo never go into git. `app.config.ts` reads
  `APP_NAME` and `BRANDING_DIR` from the git-ignored `.env.local` (EAS
  environment variables for store builds). `BRANDING_DIR` holds
  `icon.png`, `adaptive-foreground.png`, `adaptive-monochrome.png`,
  `splash-light.png` and `splash-dark.png` (1024 px). Without them the build falls back to the neutral
  files in `assets/images/` and the name `slot`.
- The adaptive icon background and both splash backgrounds come from the
  palettes (`surface`, `bg`), so `app.config.ts` imports `tokens.ts` with
  its file extension (`allowImportingTsExtensions` in `tsconfig.json`).
- The splash shows the bare mark, no disc and no name, on the theme's `bg`:
  one image per theme. The mark fills 46 % of the adaptive foreground,
  inside the launcher's circular mask.

## Shared blocks

- Live in `src/ui/`, one block per file named after the block (for example `Text`), named
  export, props as a `type`. Values only from `useTheme()`.
- Every text goes through `Text` (`design/ui/text.md`), never the bare
  React Native `Text`.
- Icons: Lucide, imported only through `src/ui/icons.tsx`
  (`design/ui/icon.md`), drawn by `react-native-svg` (native: a new native
  package needs a rebuild).
- TalkBack hears a change through `useAnnounce` (`src/hooks/useAnnounce.ts`);
  a screen that stays mounted under others uses `useAnnounceInFront`, so
  only the screen in front speaks.
- Screens read data through `useData()` (`src/data/store.tsx`, shapes in
  `src/data/types.ts`, the changes as plain functions in `src/data/changes.ts`). `src/data/demo.ts` is the demo day, for the dev
  routes, demo calls and tests.

## New shared block, step by step

1. A file in `src/ui/` named after the block, with every state from the prototype, both themes.
2. An element file in `design/ui/` and a row in the index.
3. A section in the UI kit (`src/app/dev/ui-kit.tsx`) with every variant.
4. Screenshots of the UI kit and of a screen using it, light and dark.
