import type { size as sizes, space as spaces } from '@/theme/tokens';

/** The bottom tabs' height with their padding and the system inset under them. */
export const tabBarHeight = (size: typeof sizes, space: typeof spaces, insetBottom: number): number =>
  size.tabBar + space.sm + space.lg + insetBottom;

/** How far above the screen's bottom edge the toast sits: clear of the tabs while they show, of the system
 * navigation bar on any other screen. `segments`: the open route's, as `useSegments` gives them. */
export const toastBottom = (
  segments: readonly string[],
  size: typeof sizes,
  space: typeof spaces,
  insetBottom: number,
): number => (segments[0] === '(tabs)' ? tabBarHeight(size, space, insetBottom) : insetBottom) + space.sm;
