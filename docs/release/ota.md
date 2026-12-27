# OTA update

## Check first

```sh
scripts/release-check.sh <build-id> preview       # before update:preview
scripts/release-check.sh <build-id> production    # before update:production
```

`<build-id>` is the id of the EAS build installed on the phones of that channel (`npx eas-cli build:list --platform android`). The script stops unless the working tree is clean, typecheck, lint and Jest pass, and the native fingerprint of the project matches that build. It needs a signed-in EAS account.

`npm run update:*` does not run it: `eas update` bundles the files on disk, whatever is committed, and only takes its message from the last commit. Run the check every time, and change nothing between it and the update.

## Publish

```sh
npm run update:preview      # test phones, slot-test
npm run update:production   # the clinic's phone, slot-prod
```

Each script publishes the working tree to its channel with the last commit's subject as the message, then uploads the JavaScript source maps from `dist/` to Sentry. Without the second step Sentry shows minified stack traces for errors in that update: source maps of an APK are uploaded by the EAS build, but `eas update` uploads nothing.

- `SENTRY_AUTH_TOKEN` comes from `.env.local` (read by the upload tool); without it the script stops with an error after publishing. Run `npx sentry-expo-upload-sourcemaps dist` again once the token is there, before `dist/` is overwritten.
- Check: `npx eas-cli update:insights <group id> --platform android` shows installs and failed installs.
