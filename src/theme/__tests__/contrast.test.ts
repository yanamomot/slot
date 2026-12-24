import { describe, expect, it } from '@jest/globals';

import {
  contrastRatio,
  MIN_NON_TEXT_CONTRAST,
  MIN_TEXT_CONTRAST,
} from '../contrast';
import { palettes, roomPalettes, type ColorScheme, type ColorToken } from '../tokens';

type Pair = readonly [foreground: ColorToken, background: ColorToken];

// Text the prototype puts on each background.
const TEXT_PAIRS: readonly Pair[] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surfaceMuted'],
  ['text', 'primarySoft'],
  ['text', 'warningSoft'],
  ['text', 'dangerSoft'],
  ['textMuted', 'bg'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceMuted'],
  ['primaryText', 'bg'],
  ['primaryText', 'surface'],
  ['primaryText', 'primarySoft'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'danger'],
  ['onInverse', 'inverseSurface'],
  ['inverseAccent', 'inverseSurface'],
  ['dangerText', 'surface'],
  ['dangerText', 'dangerSoft'],
  ['warningText', 'warningSoft'],
  ['success', 'surface'],
];

// Icons and borders that must stand out from their background.
const NON_TEXT_PAIRS: readonly Pair[] = [
  ['borderInput', 'surface'],
  ['primaryRing', 'surface'],
  ['primaryRing', 'bg'],
  ['success', 'successSoft'], // incoming-call icon
];

const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

describe.each(SCHEMES)('%s palette', (scheme) => {
  const colors = palettes[scheme];

  it.each(TEXT_PAIRS)('%s on %s is readable text', (foreground, background) => {
    expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });

  it.each(NON_TEXT_PAIRS)('%s on %s stands out', (foreground, background) => {
    expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(
      MIN_NON_TEXT_CONTRAST,
    );
  });

  it.each(Object.entries(roomPalettes[scheme]))('room colour %s is readable', (_key, room) => {
    expect(contrastRatio(room.chipText, room.chipBg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrastRatio(room.dot, colors.surface)).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
  });
});

describe('contrastRatio', () => {
  it('gives 21 for black on white and 1 for equal colours', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#0F766E', '#0F766E')).toBe(1);
  });

  it('refuses colours it cannot measure', () => {
    expect(() => contrastRatio('rgba(0,0,0,0.5)', '#FFFFFF')).toThrow('#RRGGBB');
    expect(() => contrastRatio('#FFF', '#000000')).toThrow('#RRGGBB');
  });
});
