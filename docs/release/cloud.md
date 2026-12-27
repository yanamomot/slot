# Cloud migrations

Database changes reach both projects from the same files in `supabase/migrations/`. The files are append-only.

```sh
npx supabase db push --remote=<session pooler URL> --dry-run   # read the list first
npx supabase db push --remote=<session pooler URL>
```

- Push **before** releasing the app that needs the change: slot-test before a `preview` update or build, slot-prod before a `production` one. An app ahead of its cloud has its changed rows refused, and they wait in the queue.
- A migration must keep the already installed app working, because phones take the new app later than the cloud changes, and a new install starts on the bundle inside its APK.
- The URL holds the database password: type it in your own terminal and keep it out of files in this repository.
