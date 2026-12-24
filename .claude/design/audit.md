# Audit record

Run: 2026-12-23, branch main (uncommitted), first run on a new app.
Scope: no shared UI existed; the run set up tokens, theme, lint and tests.
Method: tokens moved from the approved file without value changes; contrast
computed for every text and icon pair; token screen checked in the emulator.

## Decisions confirmed by the user

- Touch area at least 52 everywhere via `hitSlop`; `touchSmall` removed.
- Off-scale prototype values snapped to the scale (fonts 19/21 → 20,
  23 → 24; rows 54 → 52; day cells 58 → 60).
- `primaryText` and `primaryRing` in both palettes.
- Inter embedded; Jest and the contrast test added now.
- Skill steps adapted for React Native: UI kit as a dev-only app route,
  emulator screenshots instead of Playwright fidelity, control page and the
  profile hook postponed until shared blocks exist.

- Primary stays `#0F766E`. The clinic's own turquoise was compared on
  the button, link, selected day and focus ring and turned down: white
  text on it falls to about 2:1, and the user prefers the current green.
- Font stays Inter, compared with Roboto: Inter is embedded so it looks
  the same on any phone (the system font differs by maker), and its 600
  weight renders where the system font fell back to regular.
- Name, icon and splash are private branding outside git
  (`design/stack.md`).

## Changed during the move

- Room colours restructured into `roomPalettes.light|dark` (same values).
- `shadow` written as a CSS box-shadow string (same values).

## Not verified (and why)

- The clinic's phone: model unknown.
- Theme choice survives a restart: not persisted yet (Account screen).

## Checked in the running app

Light and dark themes, status bar style per theme, Ukrainian glyphs in
Inter 400 / 600 / 700, font scale 1.3, launcher icon inside the circular
mask, splash in light and dark.
