# OTA update

## Check and publish

```sh
scripts/publish-update.sh preview       # check, then update:preview
scripts/publish-update.sh production    # check, then update:production
```

It runs `scripts/release-check.sh` with the same arguments and publishes only when the check passes. The check can also run alone.

The check stops unless the working tree is clean, typecheck, lint, the import-cycle check and Jest pass, every file in `supabase/migrations/` is in the channel's cloud (slot-test for `preview`, slot-prod for `production`), and the native fingerprint of the project matches the installed build. It needs a signed-in EAS account.

- The cloud: it asks for the session pooler URL of that project, as `db push` does ([Cloud migrations](cloud.md)); type it in your own terminal when asked. `RELEASE_DB_URL` in the shell works too, but a value typed into a command line stays in the shell's history, so prefer the prompt; the script removes the variable before it runs anything else. A missing migration is listed: push it first.
- The build: by default the newest finished Android build of that profile, and the script prints which one it compared with. When the phones run an older build, pass its id from `npx eas-cli build:list --platform android` as a second argument: `scripts/publish-update.sh production <build-id>`.
- When EAS answers without JSON (signed out, no network), the script says so and prints the answer instead of reporting a fingerprint mismatch.

`npm run update:*` on its own does not run the check: `eas update` bundles the files on disk, whatever is committed, and only takes its message from the last commit. Publish through `publish-update.sh`, and change nothing while it runs.

## What is published

`preview` reaches the test phones (slot-test), `production` the clinic's phone (slot-prod). Each `npm run update:*` script publishes the working tree to its channel with the last commit's subject as the message, then uploads the JavaScript source maps from `dist/` to Sentry. Without the second step Sentry shows minified stack traces for errors in that update: source maps of an APK are uploaded by the EAS build, but `eas update` uploads nothing.

- `SENTRY_AUTH_TOKEN` comes from `.env.local` (read by the upload tool); without it the script stops with an error after publishing. Run `npx sentry-expo-upload-sourcemaps dist` again once the token is there, before `dist/` is overwritten.
- Check: `npx eas-cli update:insights <group id> --platform android` shows installs and failed installs.
