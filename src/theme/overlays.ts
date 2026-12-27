import type { ColorScheme } from './tokens';

// Shades laid over other colours, per theme. They live apart from tokens.ts on purpose: app.config.ts
// imports tokens.ts for the splash and icon colours, so every byte of it is part of the native
// fingerprint, and a change there gives a new runtime that no OTA update reaches (a new APK is needed).
// A colour the native side does not use goes here or in another file app.config.ts does not import.

type Overlays = { pressed: string; pressedOnFill: string };

export const overlays: Readonly<Record<ColorScheme, Overlays>> = {
  // Over a button or a card while a finger is on it.
  light: { pressed: 'rgba(28,31,30,0.14)', pressedOnFill: 'rgba(0,0,0,0.24)' },
  // Lighter, not darker: a dark shade would not show here.
  // The filled buttons are the same colour in both themes, so they darken in both.
  dark: { pressed: 'rgba(255,255,255,0.12)', pressedOnFill: 'rgba(0,0,0,0.24)' },
};
