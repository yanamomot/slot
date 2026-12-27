import { describe, expect, it } from '@jest/globals';

import { size, space } from '@/theme/tokens';

import { barHeightOf, tabBarHeight, tabItemHeight, toastBottom, toastSpace, withBar } from '../toastPlacement';

const INSET = 24;
const LABEL = 24;

describe('toastBottom', () => {
  it('sits above the tab bar while the tabs show', () => {
    for (const segments of [['(tabs)'], ['(tabs)', 'search']]) {
      expect(toastBottom(segments, size, space, INSET, LABEL, 0)).toBe(
        tabBarHeight(size, space, INSET, LABEL) + space.sm,
      );
    }
  });

  it('sits above the system inset on a screen over the tabs', () => {
    for (const segments of [['clinic', 'conflicts'], ['reminders']]) {
      expect(toastBottom(segments, size, space, INSET, LABEL, 0)).toBe(INSET + space.sm);
    }
  });

  it('sits above a bottom bar, whose height includes the system inset', () => {
    expect(toastBottom(['book', '[day]'], size, space, INSET, LABEL, 110)).toBe(110 + space.sm);
  });
});

describe('bottom bars in front', () => {
  it('takes the reported bar and forgets it when its screen leaves', () => {
    const one = withBar({}, 'a', 100);
    const two = withBar(one, 'b', 170);
    expect(barHeightOf(two)).toBe(170);
    expect(barHeightOf(withBar(two, 'b', null))).toBe(100);
    expect(barHeightOf(withBar(one, 'a', null))).toBe(0);
  });

  it('follows a bar that changes its height', () => {
    expect(barHeightOf(withBar(withBar({}, 'a', 170), 'a', 100))).toBe(100);
  });
});

describe('toastSpace', () => {
  it('leaves room under a list only while the toast shows and its height is known', () => {
    expect(toastSpace(true, 90, space)).toBe(90 + space.sm);
    expect(toastSpace(false, 90, space)).toBe(0);
    expect(toastSpace(true, 0, space)).toBe(0);
  });
});

describe('tabItemHeight', () => {
  it('keeps the usual height until the label no longer fits it', () => {
    expect(tabItemHeight(size, space, LABEL)).toBe(size.tabBar);
    expect(tabItemHeight(size, space, LABEL * 2)).toBe(size.icon + space.xs + LABEL * 2);
  });
});
