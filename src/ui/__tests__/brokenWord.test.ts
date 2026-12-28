import { describe, expect, it } from '@jest/globals';
import type { TextLayoutEvent } from 'react-native';

import { hasBrokenWord } from '../brokenWord';

// Only the lines the function reads: the rest of a native layout event plays no part here.
const layout = (...lines: string[]) => ({ nativeEvent: { lines: lines.map((text) => ({ text })) } }) as TextLayoutEvent;

describe('hasBrokenWord', () => {
  it('is false for one line and for lines wrapped between words or after a dash', () => {
    expect(hasBrokenWord(layout('Ендоскопія'))).toBe(false);
    expect(hasBrokenWord(layout('Пн–Пт 08:00–14:00 · ', 'Сб 09:00–12:00'))).toBe(false);
    expect(hasBrokenWord(layout('Пн–Пт 08:00–', '14:00'))).toBe(false);
  });

  it('is true when a word or a time is cut across lines', () => {
    expect(hasBrokenWord(layout('Костянтинопольсь', 'ка'))).toBe(true);
    expect(hasBrokenWord(layout('Пн–Пт 08:0', '0–14:00'))).toBe(true);
  });
});
