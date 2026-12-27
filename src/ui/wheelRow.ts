/** The height of one wheel row: `base`, or more once the system font makes the picked value's line taller.
 * `lineHeight`: that line at font scale 1; `room`: what stays clear around it. */
export const wheelRowHeight = (base: number, lineHeight: number, room: number, fontScale: number): number =>
  Math.max(base, Math.ceil(lineHeight * fontScale) + room);
