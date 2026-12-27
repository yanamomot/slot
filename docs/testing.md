# Testing

## Static checks and unit tests

```sh
npm run typecheck
npm run lint
npm test
```

CI (`.github/workflows/ci.yml`) runs the three on every push and pull request.

## End-to-end flows

`npm run e2e` runs the Maestro flows in `.maestro/`. Before it:

- [Maestro](https://docs.maestro.dev/getting-started/installing-maestro) is installed (tested with 2.14.0);
- an emulator is running with the dev build installed (`npm run android`);
- Metro is running (`npm start`), and the dev build has opened it once;
- the app is signed in, has restored its records and is past the welcome screen. Otherwise a flow waits five minutes and fails on «Налаштування».

Each flow resets the demo day, pins the clock and switches the automatic sync off through the dev-only routes `slot://dev/...` (`.maestro/common/launch.yaml`). Do not edit `src/` during a run: a reload breaks it. Debug output is in `~/.maestro/tests/`.

The reset replaces the records on that emulator. Use a test account and project only.

## Database tests

`supabase/tests/*.sql` are pgTAP tests of access rules, retention and add-ons. Each runs in a transaction that is rolled back. Run a whole file in the SQL editor of the **test** project, never production. The repository has no local Supabase configuration, so `supabase test db` does not run as it is.

`supabase/scripts/reset-test-to-demo.sql` empties the test project; it refuses to run anywhere else.
