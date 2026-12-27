import { describe, expect, it } from '@jest/globals';

import { wheelRowHeight } from '../wheelRow';

describe('wheelRowHeight', () => {
  it('keeps the base height while the value fits in it', () => {
    expect(wheelRowHeight(44, 34, 4, 1)).toBe(44);
    expect(wheelRowHeight(44, 34, 4, 0.85)).toBe(44);
  });

  it('grows with a large system font, in whole points', () => {
    expect(wheelRowHeight(44, 34, 4, 1.3)).toBe(49);
    expect(wheelRowHeight(44, 34, 4, 2)).toBe(72);
  });
});
