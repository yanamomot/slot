# Showcase and checks

## Device, themes, font scale

- Emulator `Medium_Phone_API_37.0` (Android 17); the prototype frame is
  390 × 844. The real check is the clinic's phone, a Redmi Note 13 Pro
  (Android 16, HyperOS 3, text size 100%).
- Both themes, switched in the app: «Тема» on the Account screen (12.1)
  or the switch at the top of the UI kit.
- Large system font: `adb shell settings put system font_scale 1.3`, then
  back to `1.0`. Nothing may be cut off; the action button stays visible.

## Routes

- Tabs in `src/app/(tabs)/`: `index` (day), `search`, `settings`.
- UI kit: `src/app/dev/ui-kit.tsx`, route `/dev/ui-kit`, opened from the
  Settings tab in a dev build (a release build redirects to `/`). It has the
  theme switch, every shared block in all variants and the tokens.
- The control page is postponed until a check can compare it with screens.

## Rule

There is no browser: fidelity is checked by emulator screenshots against
`docs/prototype/png/` in both themes. How to automate it is decided with the
first components.

## Keep current

The colour-literal ESLint rule is in `eslint.config.js`. The profile hook is
set up when the first shared block exists.

## Running the checks

1. `npm run android` once (or after native changes: fonts, plugins, app
   config), then `npm start` for JS changes. After a change to the icon,
   splash or name, run `npx expo prebuild --clean` first, then check the
   launcher icon and the splash in both themes
   (`adb shell cmd uimode night yes|no`).
2. `npm run typecheck`, `npm run lint`, `npm test` (Jest: logic, after every
   change).
3. `npm run e2e` (Maestro, `.maestro/`): whole flows of business logic on the
   emulator, at the end of a part and before a commit, with Metro running and
   no edits in `src/` meanwhile (a reload breaks the run). Debug output lands
   in `~/.maestro/tests/`. A new flow only for business logic, not for looks.
4. Screenshots: `adb exec-out screencap -p > .runs/<name>.png`.
Known noise: the dev menu button ("Tools") overlaps the top right corner in
dev builds only. uiautomator and Maestro cannot read the screen while the
undo toast's bar runs, and the toast is gone before they can: flows check a
change without "Відмінити"; undo is covered by Jest.
