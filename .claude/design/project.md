# Project

Android app (React Native + Expo dev build) for one clinic administrator,
50+: book, move and cancel patients for procedures, manage services and rooms.
Android only; no web, no iOS.

## Folders

| Path | What |
| ---- | ---- |
| `src/app/` | screens and layouts (Expo Router: every file is a route) |
| `src/theme/` | tokens, theme provider, contrast helper and its tests |
| `src/ui/` | shared UI blocks |
| `src/data/` | data shapes and the demo-day test data (until stage 4) |
| `assets/` | icons and splash images (clinic branding is not in git) |
| `docs/` | specification and prototype, local only (git-ignored) |

## Commands

| Command | What |
| ------- | ---- |
| `npm run typecheck` | `tsc --noEmit`, strict |
| `npm run lint` | ESLint (Expo config + colour-literal rule) |
| `npm test` | Jest (`jest-expo`) |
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
