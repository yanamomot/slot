# Releasing

The app reaches the phone in two ways. Pick by what changed.

| Changed                                                                            | Ship as                            | Reaches the phone                                                  |
| ---------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------ |
| JavaScript, texts, styles only                                                     | [EAS Update (OTA)](release/ota.md) | downloaded in the background at a start, applied at the next start |
| Native code, a config plugin, a native dependency, or a file the fingerprint reads | [a new APK](release/apk.md)        | the update notice on the day screen                                |

The runtime version is the native fingerprint, so an OTA update only reaches APKs built from the same native code. The fingerprint also reads files that look like plain JavaScript or settings: `package.json` (its scripts too), `app.json`, `app.config.ts` with `src/theme/tokens.ts` which it imports, `eas.json`, `.gitignore`, the branding images and `modules/`. An update published with another fingerprint succeeds and reaches no phone.

## Order of a release

1. Commit.
2. If `supabase/migrations/` changed, [push the migrations to the cloud](release/cloud.md) **before** the app that needs them. The release check stops an update while its cloud lacks one.
3. [Check and publish to `preview`](release/ota.md), then try it on a test phone.
4. Repeat for `production`.

For a new APK instead: commit, build it ([a new APK](release/apk.md)), then publish it in the `releases` bucket of that profile's Supabase project, the APK first and `version.json` after. Until `version.json` names it, no phone hears of it.

Between a new APK's build and its install on the clinic's phone, that phone still runs the old build, and an update from a newer `main` carries the new native fingerprint, so it reaches no phone until the new APK is installed. To fix the old build in that window: find its commit with `npx eas-cli build:view <old-build-id>`, branch from that commit (on one older than `eb53ef5` the release scripts are missing or older: take main's with their test, `git checkout main -- scripts/publish-update.sh scripts/release-check.sh scripts/__tests__/release-check.test.ts`), make the fix and commit it, run `npm ci` (a removed or added native package changes the fingerprint), then publish with the old build's id as the second argument: `scripts/publish-update.sh production <old-build-id>`. Without the id the check compares with the newest build, the new APK, and stops this update as a fingerprint mismatch. If a test phone still runs the old build, publish to `preview` with its old id first and try it there. Then merge the fix into `main` as well, and once the new APK is on the phone publish `main` the usual way (`npm ci`, `preview`, then `production`): the new APK was built before the fix and needs it as an update.

When something is wrong after a release, read [Rollback](release/rollback.md) before running any command. When the cloud or the phone is lost, see [Operations](operations.md).
