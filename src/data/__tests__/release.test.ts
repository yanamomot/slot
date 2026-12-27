import { describe, expect, it } from '@jest/globals';

import { parseRelease } from '../release';

describe('parseRelease', () => {
  it('reads the version code and the APK name', () => {
    expect(parseRelease({ versionCode: 7, apk: 'slot-7.apk' })).toEqual({ versionCode: 7, apk: 'slot-7.apk' });
  });

  it('rejects a broken manifest', () => {
    expect(() => parseRelease(null)).toThrow();
    expect(() => parseRelease({ versionCode: '7', apk: 'slot-7.apk' })).toThrow();
    expect(() => parseRelease({ versionCode: 0, apk: 'slot-7.apk' })).toThrow();
    expect(() => parseRelease({ versionCode: 7, apk: '../slot.apk' })).toThrow();
    expect(() => parseRelease({ versionCode: 7, apk: 'slot.zip' })).toThrow();
  });
});
