import { describe, expect, it } from '@jest/globals';

import { RELEASE_CHECK_EVERY_MS } from '@/config';

import { isCheckDue, isNewer } from '../release';

describe('isNewer', () => {
  const release = { versionCode: 7, apk: 'slot-7.apk' };

  it('offers only a higher version code', () => {
    expect(isNewer(release, '6')).toBe(true);
    expect(isNewer(release, '7')).toBe(false);
    expect(isNewer(release, '8')).toBe(false);
  });

  it('offers nothing when the installed version code is unknown', () => {
    expect(isNewer(release, null)).toBe(false);
    expect(isNewer(release, 'dev')).toBe(false);
  });
});

describe('isCheckDue', () => {
  it('asks at the first chance, then not before the interval passes', () => {
    expect(isCheckDue(null, 1_000)).toBe(true);
    expect(isCheckDue(1_000, 1_000 + RELEASE_CHECK_EVERY_MS - 1)).toBe(false);
    expect(isCheckDue(1_000, 1_000 + RELEASE_CHECK_EVERY_MS)).toBe(true);
  });
});
