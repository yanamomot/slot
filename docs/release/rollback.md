# Rollback

## The local database only goes forward

The app refuses to start on a database migrated by newer code (`src/data/db/migrate.ts`): the crash screen shows, and «Спробувати ще раз» cannot help. Updates can add migrations (`MIGRATIONS` in `src/data/db/schema.ts`), but the bundle **embedded** in an APK stays as old as that APK.

**Never roll back to the embedded bundle while the phone's APK was built before the newest entry of `MIGRATIONS`.** Compare the commit of its build (`npx eas-cli build:view <build id>`) with `git log -1 -- src/data/db/schema.ts`. That means:

- no `eas update:roll-back-to-embedded`;
- no `eas update:rollback` unless you know an earlier update exists for this runtime version and it has every migration: with no earlier update it rolls back to the embedded bundle;
- no "Clear data" on the phone: it starts again on the embedded bundle.

## Roll forward (the default)

1. Undo the bad change in git (`git revert`), or fix it. **Keep every entry of `MIGRATIONS`**, unchanged: if the bad commit added one, revert the other parts only. A faulty migration is fixed by a new entry after it.
2. [Check and publish](ota.md): `preview` first, then `production`.
3. On the phone, close the app and open it, wait a minute while online, then close and open it again. This works from the crash screen too: the update is fetched at launch.

## Republish an earlier update

Faster, and safe only if no entry of `MIGRATIONS` was added between that update and the bad one.

```sh
npx eas-cli update:list --branch production          # find the group id of the last good update
npx eas-cli update:republish --group <group id>
npx eas-cli update:insights <new group id> --platform android
```

The republished bundle keeps its source maps in Sentry. The next normal update replaces it, so fix the code in git before publishing again.
