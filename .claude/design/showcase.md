# Showcase and checks

## Device, themes, font scale

- Emulator `Medium_Phone_API_37.0` (Android 17); the prototype frame is
  390 × 844. The real check is the clinic's phone, a Redmi Note 13 Pro
  (Android 16, HyperOS 3, text size 100%).
- Both themes, switched in the app: «Тема» on the Account screen (12.1)
  or the switch at the top of the UI kit.
- Large system font: `adb shell settings put system font_scale 1.3`, then
  back to `1.0`. Nothing may be cut off; the action button stays visible.
- The limit check, after a layout change: `font_scale 2.0` with the largest
  display size (Settings → Display). Everything must stay reachable.

## Routes

- Tabs in `src/app/(tabs)/`: `index` (day), `search`, `settings`.
- UI kit: `src/app/dev/ui-kit.tsx`, route `/dev/ui-kit`, opened from the
  Settings tab in a dev build (a release build redirects to `/`). It has the
  theme switch, every shared block in all variants and the tokens, except
  `ClockNotice` (it shows nothing unless the phone's clock is wrong).
- Control page: `src/app/dev/control.tsx`, route `/dev/control` (last
  section of the UI kit): a booking time step built from the profile only,
  with mocked times; `?state=empty` and `?state=stale` show the other
  states. It has no `WeekStrip` or `SuggestionCard`: both need the store.
  Compared by eye with the real step (`book/[day]/time.tsx`).

## Rule

There is no browser: fidelity is checked by emulator screenshots against
`docs/prototype/png/` in both themes. The comparison is not automated.

## Keep current

The colour-literal ESLint rule is in `eslint.config.js`. A Stop hook
(`.claude/settings.json`, `.claude/hooks/design-sync-check.py --blocks
src/ui --unit file`) names a new, changed or deleted block of `src/ui/`
that the profile does not follow: update the profile, or answer why not
(a helper such as `ring.ts`, logic only).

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
4. Screenshots: `adb exec-out screencap -p > .runs/<name>.png`. Maestro's
   `scrollUntilVisible` does not move the UI kit's long scroll: page it with
   `adb shell input swipe` and find the text in `uiautomator dump`.
Known noise: the dev menu button ("Tools") overlaps the top right corner in
dev builds only. uiautomator and Maestro cannot read the screen while the
undo toast's bar runs, and the toast is gone before they can: flows check a
change without "Відмінити"; undo is covered by Jest.
