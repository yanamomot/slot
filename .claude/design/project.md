# Project

Android app (React Native + Expo dev build) for one clinic administrator,
50+: book, move and cancel patients for procedures, manage services and rooms.
Android only; no web, no iOS.

## Folders

| Path | What |
| ---- | ---- |
| `src/app/` | screens and layouts (Expo Router: every file is a route) |
| `src/theme/` | tokens, pressed overlays, theme provider, contrast helper and its tests |
| `src/ui/` | shared UI blocks |
| `src/data/` | data shapes, the data provider, visit and free-time rules (`visit.ts`, `slots.ts`), the demo day; `db/` the local database, `cloud/` Supabase |
| `src/features/` | screen logic and blocks by feature (booking, day, sync, settings and others) |
| `src/format/` | dates, money, phones and texts for the screen |
| `src/hooks/` | shared hooks |
| `src/config.ts` | business rules and technical numbers |
| `modules/` | local native (Kotlin) modules |
| `scripts/` | release check, publishing an update |
| `supabase/migrations/` | the cloud schema, append-only; the same tables and columns as `src/data/db/schema.ts` (a test checks it) |
| `supabase/tests/` | pgTAP tests of the cloud, run by CI on a local database (`supabase/config.jsonc`) |
| `.maestro/` | Maestro flows of business logic on the emulator |
| `assets/` | icons and splash images (clinic branding is not in git) |
| `docs/` | setup, testing, release, operations; `tz/` (specification) and `prototype/` are local only (git-ignored) |

## Commands

| Command | What |
| ------- | ---- |
| `npm run typecheck` | `tsc --noEmit`, strict |
| `npm run lint` | ESLint (Expo config, floating promises, colour literals, layer and icon imports) |
| `npm test` | Jest (`jest-expo`) |
| `npm run e2e` | Maestro flows (emulator, Metro running) |
| `npm run android` | build the dev build and open it in the emulator |
| `npm start` | Metro for an installed dev build |

## Conventions

- Layers: screen → hooks → business logic → repositories → sync.
- Interface texts verbatim from the prototype; everything committed is English.
- Clinic name and logo come from `.env.local` / EAS variables, never from git.
- Navigation goes through `useGuardedRouter()` (`src/hooks/`), never the bare
  `router` of Expo Router: a repeated tap while a screen opens is ignored.
- A screen that throws while drawing shows the root `ErrorBoundary`
  (`src/app/_layout.tsx`): «Щось пішло не так» + «Спробувати ще раз».
- Data: the screens read `useData()` (`src/data/store.tsx`), loaded once from
  the local SQLCipher database (`src/data/db/`, key in the Android keystore)
  and written back as a diff after every change. Every change goes through
  `commit` in the provider: the database first, then the screen; a screen
  awaits the action and goes on only when it returns success, otherwise
  «Не вдалося зберегти» shows over it. A schema change is a new
  entry in `MIGRATIONS` (`src/data/db/schema.ts`), never an edit of one.
- The theme choice is kept in `expo-sqlite/kv-store`, read before the database.
