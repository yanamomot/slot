import { describe, expect, it } from '@jest/globals';

import { codeOf, failureOf, isCloudDownStatus } from '../failure';

describe('failureOf', () => {
  it.each([
    [0, 'offline'],
    [401, 'signedOut'],
    [408, 'cloudDown'],
    [429, 'cloudDown'],
    [500, 'cloudDown'],
    [503, 'cloudDown'],
    [400, 'rejected'],
    [403, 'rejected'],
    [409, 'rejected'],
  ] as const)('reads status %i as %s', (status, kind) => {
    expect(failureOf(status, 'm')).toEqual({ kind, message: 'm' });
  });
});

describe('isCloudDownStatus', () => {
  it('is true only for a cloud that cannot serve now', () => {
    expect([0, 200, 400, 401, 403, 404, 408, 429, 500, 502, 504].filter(isCloudDownStatus)).toEqual([
      408, 429, 500, 502, 504,
    ]);
  });
});

describe('codeOf', () => {
  it.each([
    ['23505: duplicate key (phone)=(+380671234567)', '23505'],
    ['PGRST204: no column', 'PGRST204'],
    [': Bad Request', 'no code'],
    ['+380671234567 is taken', 'no code'],
  ])('keeps only the code of "%s"', (message, code) => {
    expect(codeOf(message)).toBe(code);
  });
});
