/** Where a target sits in the window, as `measureInWindow` gives it. */
export type TargetRect = { x: number; y: number; width: number; height: number };

export type HintPlacement = {
  /** Below the target with the arrow on top, or above it with the arrow at the bottom. */
  side: 'below' | 'above';
  /** From the window's top (below) or bottom (above) to the card's edge. */
  offset: number;
  /** From the card's left edge to the arrow's left edge. */
  arrowLeft: number;
  /** The room on the card's side, short of the system bar: a taller card scrolls its text. */
  maxHeight: number;
};

type PlacementInput = {
  target: TargetRect;
  windowWidth: number;
  windowHeight: number;
  /** The status and navigation bars, which the card keeps out of. */
  insets: { top: number; bottom: number };
  /** The space between the card and the window's sides. */
  margin: number;
  /** The space between the target and the card. */
  gap: number;
  /** The card's corner radius: the arrow keeps clear of the corners. */
  radius: number;
  arrow: number;
};

/** The card goes below a target in the top half of the window and above one in the bottom half, so it
 * has the larger room for a large system font and is held within it; its arrow points at the target's
 * centre. */
export const hintPlacement = ({
  target,
  windowWidth,
  windowHeight,
  insets,
  margin,
  gap,
  radius,
  arrow,
}: PlacementInput): HintPlacement => {
  const below = target.y + target.height / 2 <= windowHeight / 2;
  const cardWidth = windowWidth - 2 * margin;
  const centre = target.x + target.width / 2 - margin - arrow / 2;
  const arrowLeft = Math.min(Math.max(centre, radius), cardWidth - radius - arrow);
  const side = below ? 'below' : 'above';
  const offset = below ? target.y + target.height + gap : windowHeight - target.y + gap;
  const maxHeight = windowHeight - offset - (below ? insets.bottom : insets.top) - margin;
  return { side, offset, arrowLeft, maxHeight };
};
