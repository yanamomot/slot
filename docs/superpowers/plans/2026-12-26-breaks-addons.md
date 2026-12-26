# Breaks by weekday and service add-ons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rooms get any number of breaks per weekday (with copying a day to other days), and services get add-ons whose minutes and prices are added to a visit and can be changed on it later.

**Architecture:** `daily_breaks` gains `weekday`; a new synced table `service_addons` is the catalogue; a visit keeps a JSON snapshot of its picked add-ons in `appointments.addons`, with `duration_min` / `price_kop` as totals. Pure logic (schedule, drafts, totals) lives in `src/features/**` and is unit-tested first; screens are built on the existing UI kit and shown to Yana before they are finished.

**Tech Stack:** Expo SDK 58, React Native 0.88, React 19 + Compiler, TypeScript strict, expo-router, expo-sqlite, Supabase (Postgres, RLS, pgTAP), Jest, Maestro.

**Spec:** [docs/superpowers/specs/2026-12-26-breaks-addons-design.md](../specs/2026-12-26-breaks-addons-design.md) and its four parts.

## Global Constraints

- Ships as an OTA update on the installed production build: no new native dependency; `npx expo-updates fingerprint:generate` must equal build 4's fingerprint before `update:production`.
- No `any`, no `as` casts outside a commented boundary, no disabled lint rules. Numbers in `src/config.ts`, design values in the theme.
- Every user-facing text is a placeholder until Yana approves it on a screenshot; texts follow `docs/tz/08-messages.md` style.
- Only test data on slot-test; slot-prod is touched only by `supabase db push` from Yana's Terminal.
- After each task: `npm run typecheck`, `npm run lint`, `npm test`, Maestro (`npm run e2e`, with `.runs/cloud503/noupdate` present), then commit without asking (project rule). Prettier only on changed files: `npx prettier --single-quote --print-width 120 --write <files>`; `zsh .runs/scan.sh` before each commit.
- Commit messages and code in English; no AI attribution.
- UI tasks: screenshots on the emulator in the light and the dark theme, shown to Yana; the task is done only after her OK on look and texts.

## Review Focus

1. A break that starts exactly when a visit ends, or ends when the day ends: free times must start right at its end, and no slot may straddle it (Task 3 test `free time resumes at a break's end`).
2. An add-on with neither minutes nor price: it shows by name only and changes no total (Task 6 test `an add-on without minutes or price changes nothing`).
3. Hidden add-ons on an old visit: still listed and ticked on the visit, never offered on step 2 (Task 8 test `a hidden add-on stays on the visit that has it`).
4. Copying to a day whose hours are shorter than the copied breaks: that day is invalid and save is blocked (Task 4 test `copied breaks outside the day's hours make it invalid`).
5. A malformed `addons` value from the cloud (not an array, a missing name): the pull refuses it with a clear error instead of crashing a screen later (Task 2 test `parseAddonPicks throws on a malformed list`).

## Tasks

1. [Tasks 1–3: cloud and phone data, free time](2026-12-26-breaks-addons/1-data-and-schedule.md)
2. [Tasks 4–5: room hours, breaks and copying](2026-12-26-breaks-addons/2-room-hours.md)
3. [Tasks 6–8: add-ons in settings, booking and on a visit](2026-12-26-breaks-addons/3-addons.md)
4. [Tasks 9–10: demo data, e2e, docs and rollout](2026-12-26-breaks-addons/4-finish.md)
