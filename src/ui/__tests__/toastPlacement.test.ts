import { describe, expect, it } from '@jest/globals';

import { size, space } from '@/theme/tokens';

import { tabBarHeight, toastBottom } from '../toastPlacement';

const INSET = 24;

describe('toastBottom', () => {
  it('sits above the tab bar while the tabs show', () => {
    for (const segments of [['(tabs)'], ['(tabs)', 'search']]) {
      expect(toastBottom(segments, size, space, INSET)).toBe(tabBarHeight(size, space, INSET) + space.sm);
    }
  });

  it('sits above the system inset on a screen over the tabs', () => {
    for (const segments of [['clinic', 'conflicts'], ['reminders']]) {
      expect(toastBottom(segments, size, space, INSET)).toBe(INSET + space.sm);
    }
  });
});
