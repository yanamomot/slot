# New APK

1. `npx eas-cli build --profile preview --platform android` (or `--profile production`). EAS raises the version code by itself; the build uploads the R8 mapping and the source maps to Sentry. Run it only when `git status` is empty, so the build's commit is the code it holds. `requireCommit` cannot do this check: with it EAS packs only what git holds, and the git-ignored `branding/` folder never reaches the build.
2. Upload the APK to the `releases` bucket of that profile's Supabase project as `slot-<versionCode>.apk`.
3. Only then upload `version.json`: `{ "versionCode": <versionCode>, "apk": "slot-<versionCode>.apk" }`. This order keeps the manifest from naming a file that is not there yet.

An APK signed with another key (a local release build) cannot be installed over an EAS build: the phone keeps EAS builds only. An installed APK cannot be replaced by an older one, as version codes only grow.

Build a new APK soon after an update that added a local database migration, so that the update embedded in the APK knows the database again ([Rollback](rollback.md)).

## Environments

| Profile, channel, EAS environment | Supabase project | Phones |
| --- | --- | --- |
| `preview` | slot-test | test phones |
| `production` | slot-prod | the clinic's |

Both EAS environments share every variable except `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. These override `.env.local` (slot-test) in `eas update` too, so a production update points at slot-prod.
