import type { size as sizes, space as spaces } from '@/theme/tokens';

/** A tab: its icon over its label. A very large system font (past about 1.3) makes it higher. */
export const tabItemHeight = (size: typeof sizes, space: typeof spaces, labelHeight: number): number =>
  Math.max(size.tabBar, size.icon + space.xs + labelHeight);

/** The bottom tabs' height with their padding and the system inset under them. */
export const tabBarHeight = (
  size: typeof sizes,
  space: typeof spaces,
  insetBottom: number,
  labelHeight: number,
): number => tabItemHeight(size, space, labelHeight) + space.sm + space.lg + insetBottom;

/** How far above the screen's bottom edge the toast sits: clear of the tabs while they show, of the system
 * navigation bar on any other screen. `segments`: the open route's, as `useSegments` gives them. */
export const toastBottom = (
  segments: readonly string[],
  size: typeof sizes,
  space: typeof spaces,
  insetBottom: number,
  labelHeight: number,
): number => (segments[0] === '(tabs)' ? tabBarHeight(size, space, insetBottom, labelHeight) : insetBottom) + space.sm;
