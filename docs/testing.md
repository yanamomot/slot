# Testing

## Static checks and unit tests

```sh
npm run typecheck
npm run lint
npm test
```

CI (`.github/workflows/ci.yml`) runs the three, the import-cycle check and the [database tests](#database-tests) on every push and pull request.

## Which test where

Every new or changed behaviour gets a test in the same commit, at the level that catches it best:

- a rule or a calculation: a unit test next to it (`src/**/__tests__/`);
- what a screen does on a tap: a screen test in `src/__tests__/screens/`. It renders the real screens with `renderRouter` and the app's providers over a demo database (`appUnderTest`, `demoDatabase` in `src/testing/`), with the cloud mocked by `jest.mock('@/data/cloud/client')` (the manual mock in `src/data/cloud/__mocks__/`; add `jest.mock('@/features/calls/CallsProvider')` for screens that read the calls). Without it the test reaches the real Supabase client;
- a decision of the native call module: a JUnit test in `modules/phone-calls/android/src/test/`, of a plain function in `CallRules.kt` (the Android calls stay in `CurrentCall.kt`). Run it with `cd android && ./gradlew :phone-calls:testDebugUnitTest` after `npx expo prebuild`; CI does not run it, so run it with every change to the module;
- which keys a field takes: a JUnit test in `modules/input-filter/android/src/test/`, of `TypedCharacters.kt`, run with `./gradlew :input-filter:testDebugUnitTest` the same way;
- a whole business flow across screens on the device: a Maestro flow (below). Not for layout or colours.

A test counts only if it fails without the code it covers: write it first, or break the code on purpose and watch it fail.

Counts and dates carry a no-break space (`NBSP`). A Maestro regex puts `.` where one stands (`'Сьогодні.*9.записів'`); a Jest test writes `${NBSP}`.

## End-to-end flows

`npm run e2e` runs the Maestro flows in `.maestro/`. Before it:

- [Maestro](https://docs.maestro.dev/getting-started/installing-maestro) is installed (tested with 2.14.0; 2.7.0 is the oldest that types Cyrillic);
- an emulator is running with the dev build installed (`npm run android`);
- Metro is running (`npm start`), and the dev build has opened it once;
- the app is signed in, has restored its records and is past the welcome screen. Otherwise a flow waits five minutes and fails on «Налаштування».

Each flow resets the demo day, pins the clock and switches the automatic sync off through the dev-only routes `slot://dev/...` (`.maestro/common/launch.yaml`). Do not edit `src/` during a run: a reload breaks it. Debug output is in `~/.maestro/tests/`.

The reset replaces the records on that emulator. Use a test account and project only.

## Dev routes

A dev build only; a release build redirects to the day. Open one with `adb shell am start -a android.intent.action.VIEW -d "slot://dev/<route>"`.

| Route                                     | What it does                                       |
| ----------------------------------------- | -------------------------------------------------- |
| `reset` (`?empty=1`)                      | puts the demo day back, or empties the clinic      |
| `clock?at=demo` · `next-morning` · `real` | pins the clock, or lets it run                     |
| `auto-sync?on=1` · `0`                    | switches the automatic sync                        |
| `sync`                                    | runs one sync                                      |
| `restore` (`?state=failed`)               | shows the restore screens                          |
| `hints?seen=1` · `0`                      | marks the one-time hints seen, or brings them back |
| `ui-kit`                                  | every shared block                                 |

## Database tests

`supabase/tests/*.sql` are pgTAP tests of access rules, constraints, retention and add-ons. Each runs in a transaction that is rolled back. CI runs them on a local database made from `supabase/migrations/` (`supabase/config.jsonc`), with no secret of a cloud project. With Docker running, the same here:

```sh
npx supabase db start
npx supabase test db
npx supabase stop
```

Without Docker, run a whole file in the SQL editor of the **test** project, never production.

`supabase/scripts/reset-test-to-demo.sql` empties the test project; it refuses to run anywhere else.
