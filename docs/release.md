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

Between a new APK's build and its install on the clinic's phone, that phone still runs the old build. An update for it is published from the commit the old build was made from, with the old build's id as the second argument (`scripts/publish-update.sh production <old-build-id>`): an update from a newer `main` carries the new native fingerprint and reaches no phone.

When something is wrong after a release, read [Rollback](release/rollback.md) before running any command. When the cloud or the phone is lost, see [Operations](operations.md).
