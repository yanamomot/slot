import { describe, expect, it } from '@jest/globals';

import { formatPrice } from '../money';

describe('prices', () => {
  it('shows whole hryvnias grouped by three', () => {
    expect(formatPrice(180_000)).toBe('1\u00A0800\u00A0₴');
    expect(formatPrice(75_000)).toBe('750\u00A0₴');
    expect(formatPrice(255_000)).toBe('2\u00A0550\u00A0₴');
    expect(formatPrice(12_345_600)).toBe('123\u00A0456\u00A0₴');
  });
});
