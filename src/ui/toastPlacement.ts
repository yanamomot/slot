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

/** The heights of the bottom bars in front, by the bar's id. */
export type BarHeights = Readonly<Record<string, number>>;

/** The bars with one bar's height set, or with the bar gone (`null`). */
export const withBar = (bars: BarHeights, id: string, height: number | null): BarHeights => {
  const { [id]: _previous, ...others } = bars;
  return height === null ? others : { ...others, [id]: height };
};

export const barHeightOf = (bars: BarHeights): number => Math.max(0, ...Object.values(bars));

/** How far above the screen's bottom edge the toast sits: clear of the tabs while they show, of the system
 * navigation bar on any other screen, and of a screen's `BottomBar` (`barHeight`, which includes that
 * inset; 0 without one). `segments`: the open route's, as `useSegments` gives them. */
export const toastBottom = (
  segments: readonly string[],
  size: typeof sizes,
  space: typeof spaces,
  insetBottom: number,
  labelHeight: number,
  barHeight: number,
): number =>
  Math.max(segments[0] === '(tabs)' ? tabBarHeight(size, space, insetBottom, labelHeight) : insetBottom, barHeight) +
  space.sm;

/** The room a scroll leaves under its last item while the toast is over it. */
export const toastSpace = (shown: boolean, toastHeight: number, space: typeof spaces): number =>
  shown && toastHeight > 0 ? toastHeight + space.sm : 0;
