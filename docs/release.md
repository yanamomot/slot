# Releasing

The app reaches the phone in two ways. Pick by what changed.

| Changed                                                                     | Ship as          | Reaches the phone                                                  |
| --------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------ |
| JavaScript, texts, styles only                                              | EAS Update (OTA) | downloaded in the background at a start, applied at the next start |
| Native code, a config plugin, a native dependency, `app.json` native fields | a new APK        | the update notice on the day screen                                |

The runtime version is the native fingerprint, so an OTA update only reaches APKs built from the same native code. If unsure, run `npx expo-updates fingerprint:generate` and compare it with the build's fingerprint on expo.dev.

## OTA update (preview)

```sh
npm run update:preview
```

It publishes the current commit to the `preview` channel with the commit subject as the message, then uploads the JavaScript source maps from `dist/` to Sentry. Without the second step Sentry shows minified stack traces for errors in that update: source maps of an APK are uploaded by the EAS build, but `eas update` uploads nothing.

- Commit first: the update is labelled with the last commit.
- `SENTRY_AUTH_TOKEN` comes from `.env.local` (read by the upload tool); without it the script stops with an error after publishing. Run `npx sentry-expo-upload-sourcemaps dist` again once the token is there, before `dist/` is overwritten.
- Check: `npx eas-cli update:insights <group id> --platform android` shows installs and failed installs.

## New APK (preview)

1. `npx eas-cli build --profile preview --platform android`. EAS raises the version code by itself; the build uploads the R8 mapping and the source maps to Sentry.
2. Upload the APK to the `releases` bucket of Supabase Storage as `slot-<versionCode>.apk`.
3. Only then upload `version.json`: `{ "versionCode": <versionCode>, "apk": "slot-<versionCode>.apk" }`. This order keeps the manifest from naming a file that is not there yet.

An APK signed with another key (a local release build) cannot be installed over an EAS build: the phone keeps EAS builds only.

## Production

Same steps with the `production` profile and channel, against the production Supabase project. Not set up yet.
