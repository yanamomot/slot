import { describe, expect, it } from '@jest/globals';

import { CLOCK_WRONG_AFTER_MS } from '@/config';

import { isClockWrong, needsStamp } from '../clockCheck';

const NOW = Date.parse('2026-12-15T10:15:00+02:00');
const FAR = CLOCK_WRONG_AFTER_MS + 1;

describe('isClockWrong', () => {
  it('says nothing before the cloud gave any time', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: null, last: null })).toBe(false);
  });

  it.each([
    ['ahead', FAR, true],
    ['behind', -FAR, true],
    ['at the limit', CLOCK_WRONG_AFTER_MS, false],
    ['right', 0, false],
  ])('judges a clock %s by the latest answer of the cloud', (_, skew, wrong) => {
    expect(isClockWrong({ phoneNow: NOW, skew, stamp: null, last: null })).toBe(wrong);
  });

  it('warns when the clock is behind a stamp of the server', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: NOW + FAR, last: null })).toBe(true);
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: NOW + CLOCK_WRONG_AFTER_MS, last: null })).toBe(false);
  });

  it('takes an old stamp as no sign of a clock ahead', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: NOW - 30 * FAR, last: null })).toBe(false);
  });

  it('keeps a wrong verdict after a sleep until the clock agrees with the time the last answer vouches for', () => {
    // A day ahead at the answer; then the phone slept, so the measurement no longer applies.
    const last = { skew: 24 * 60 * FAR, serverAtLeast: NOW - 24 * 60 * FAR };
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: null, last })).toBe(true);
    // The clock was put right since.
    expect(isClockWrong({ phoneNow: last.serverAtLeast, skew: null, stamp: null, last })).toBe(false);
  });

  it('keeps no verdict of a clock the last answer found right', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: null, stamp: null, last: { skew: 0, serverAtLeast: NOW - FAR } })).toBe(
      false,
    );
  });

  it('trusts the latest answer over an older stamp', () => {
    expect(isClockWrong({ phoneNow: NOW, skew: 0, stamp: NOW + FAR, last: null })).toBe(false);
  });
});

describe('needsStamp', () => {
  it('reads the stamp only while no answer of the cloud is known', () => {
    expect(needsStamp(null)).toBe(true);
    expect(needsStamp(0)).toBe(false);
    expect(needsStamp(FAR)).toBe(false);
  });
});
