# Audit record

Run: 2026-12-30, branch main, a re-run after typed times replaced the
wheels. The first run (2026-12-23) set up tokens, theme, lint and tests.
Scope: the whole profile against the code and the decisions since then
(typed `TimeInput` and duration fields, `ring()` for a selected border,
add-ons under their row, the native key filter, `MaskRest`, a splash
without a disc).
Method: the profile check of the skill; every block of `src/ui/` matched to an element
file; the UI kit, the hours and service screens and the control page
screenshotted on the emulator in light, dark and at `font_scale 1.3`.

## Decisions kept from the first run

- Touch area at least 52 via `hitSlop`; off-scale prototype values snapped
  to the scale; primary stays `#0F766E`; font stays Inter (embedded).
- Name, icon and splash are private branding outside git (`design/stack.md`).

## Changed in this run

- Index: the field row names `TimeInput`; `Wheel`, `ClockWheels` and
  `TimeBox` are gone from the code and the profile.
- `stack.md`: one splash image per theme, the bare mark with no disc.
- `ui/card.md`: `highlighted` is a `primaryRing` ring from `ring()`, not a
  thicker border.
- `patterns/booking-step.md`: the scroll (`ToastScrollView`, paddings,
  `StepProgress` first), `DisabledReason` over the main button, and the
  blocks of the time step shared by booking and the move.
- UI kit: `DisabledReason`, `LeaveSheet`, `AffectedVisits` (in time order)
  and a link to the control page.
- Control page `/dev/control` built (postponed in the first run until
  shared blocks existed). Its gaps went into `booking-step.md`.
- Stop hook `design-sync-check.py` set up (`showcase.md`, Keep current).

## Not indexed, on purpose

Helpers in `src/ui/` (`MaskRest`, `keyFilter`, `ring`, `brokenWord`,
`hintPlacement`, `toast*`) and blocks of one flow (`BreakRow`,
`UpdateNotice`, `TimeChange`); the time step's blocks are named in its
pattern.

## Not verified (and why)

- `font_scale 2.0` with the largest display size: not rerun, the layout of
  the shared blocks did not change in this run.
- The clinic's phone (Redmi, HyperOS): the typed time field with its own
  keyboard is checked by Яна on the phone.
