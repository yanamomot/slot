import { describe, expect, it } from '@jest/globals';

import { CLOCK_WRONG_AFTER_MS } from '@/config';

import { isClockWrong } from '../clockCheck';

const NOW = Date.parse('2026-12-15T10:15:00+02:00');
const FAR = CLOCK_WRONG_AFTER_MS + 1;

describe('isClockWrong', () => {
  it('says nothing before the cloud gave any time', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: null })).toBe(false);
  });

  it.each([
    ['ahead', FAR, true],
    ['behind', -FAR, true],
    ['at the limit', CLOCK_WRONG_AFTER_MS, false],
    ['right', 0, false],
  ])('judges a clock %s by the latest answer of the cloud', (_, skew, wrong) => {
    expect(isClockWrong({ phoneNow: NOW, skew, stamp: null })).toBe(wrong);
  });

  it('warns when the clock is behind a stamp of the server', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: NOW + FAR })).toBe(true);
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: NOW + CLOCK_WRONG_AFTER_MS })).toBe(false);
  });

  it('takes an old stamp as no sign of a clock ahead', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: NOW - 30 * FAR })).toBe(false);
  });

  it('trusts the latest answer over an older stamp', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: 0, stamp: NOW + FAR })).toBe(false);
  });
});
