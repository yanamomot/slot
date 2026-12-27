# slot

An Android app for booking patients at a small clinic: React Native, Expo (dev build), TypeScript, a local encrypted SQLite database synced to Supabase.

## Quick start

```sh
npm ci
# create .env.local: see docs/setup.md
npm run android    # build the dev build and open it in the emulator
npm start          # later: Metro for the installed dev build
```

The app does not start without a Supabase project and a Google web client ID.

## Documentation

- [Setup](docs/setup.md): tools, environment variables, Supabase, Google sign-in.
- [Testing](docs/testing.md): typecheck, lint, Jest, end-to-end flows, database tests.
- [Releasing](docs/release.md): OTA updates, new APKs, rollback.
- [Operations](docs/operations.md): the cloud is paused, restore from backup, lost phone.

The specification and prototype (`docs/tz/`, `docs/prototype/`) are kept outside git. Comments and design notes that mention "docs:", "specification" or screen numbers refer to them, and "decision NN" refers to the decision notes in `docs/decisions/`, kept outside git too.
