# Setup

## Tools

- Node 22.13 or later in the 22 line (`.nvmrc`, which CI reads too), then `npm ci`.
- A JDK, the Android SDK and an emulator with Google Play services and a Google account, as in [Expo's environment guide](https://docs.expo.dev/get-started/set-up-your-environment/).
- A local build needs 4 GB for Gradle, or `expo-updates` fails to build:

  ```sh
  export GRADLE_OPTS="-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g"
  ```

## Environment variables

Put them in `.env.local` for local work, and in the EAS environments `preview` and `production` for builds and updates. Do not use `.env` or `.env.production`: git does not ignore them yet.

| Name                                   | Needed for                                                                                                                        |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`             | the app (it does not start without it)                                                                                            |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the app (it does not start without it)                                                                                            |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`     | Google sign-in (the app does not start without it)                                                                                |
| `EXPO_PUBLIC_REPORT_EMAIL`             | sending a report; without it that button ends on the crash screen                                                                 |
| `EXPO_PUBLIC_SENTRY_DSN`               | crash reports; optional locally, an EAS build stops without it                                                                    |
| `SENTRY_AUTH_TOKEN`                    | uploading source maps                                                                                                             |
| `APP_NAME`                             | the app's name; optional, `slot` without it                                                                                       |
| `BRANDING_DIR`                         | a folder with `icon.png`, `adaptive-foreground.png`, `adaptive-monochrome.png`, `splash.png`; optional, neutral images without it |

Never put the Supabase `service_role` key or the database password in any of them.

## Supabase

Use a separate project for development.

1. [Push the migrations](release/cloud.md). The CLI comes with `npm ci` (`npx supabase`).
2. Authentication, Providers: enable Google with the web client ID and secret, and turn on "Skip nonce check".
3. Sign in once in the app, then add that account in the SQL editor, with its id from Authentication, Users:

   ```sql
   insert into public.app_users (user_id) values ('<user id>');
   ```

4. Turn off new sign-ups. Only accounts listed in `app_users` read or change data.

## Google sign-in

In Google Cloud, create a web OAuth client (its ID is the variable above) and an Android OAuth client for the package `com.yanamomot.slot` with the SHA-1 of the key that signs the build. Each key needs its own Android client: the local debug key and the EAS build key differ. After the first `npm run android`, `cd android && ./gradlew signingReport` prints the debug SHA-1; `npx eas-cli credentials` shows the EAS one. A wrong or missing SHA-1 makes sign-in fail with `DEVELOPER_ERROR`.
