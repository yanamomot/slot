import { describe, expect, it } from '@jest/globals';

import { size, space } from '@/theme/tokens';

import { tabBarHeight, tabItemHeight, toastBottom } from '../toastPlacement';

const INSET = 24;
const LABEL = 24;

describe('toastBottom', () => {
  it('sits above the tab bar while the tabs show', () => {
    for (const segments of [['(tabs)'], ['(tabs)', 'search']]) {
      expect(toastBottom(segments, size, space, INSET, LABEL)).toBe(tabBarHeight(size, space, INSET, LABEL) + space.sm);
    }
  });

  it('sits above the system inset on a screen over the tabs', () => {
    for (const segments of [['clinic', 'conflicts'], ['reminders']]) {
      expect(toastBottom(segments, size, space, INSET, LABEL)).toBe(INSET + space.sm);
    }
  });

  it('sits above the main button of a booking step', () => {
    expect(toastBottom(['book', '[day]', 'patient'], size, space, INSET, LABEL)).toBe(
      space.md + size.controlLarge + space.xl + INSET + space.sm,
    );
  });
});

describe('tabItemHeight', () => {
  it('keeps the usual height until the label no longer fits it', () => {
    expect(tabItemHeight(size, space, LABEL)).toBe(size.tabBar);
    expect(tabItemHeight(size, space, LABEL * 2)).toBe(size.icon + space.xs + LABEL * 2);
  });
});
