import { describe, expect, it } from '@jest/globals';

import { hintPlacement } from '../hintPlacement';

const base = {
  windowWidth: 390,
  windowHeight: 844,
  insets: { top: 32, bottom: 48 },
  margin: 16,
  gap: 12,
  radius: 16,
  arrow: 18,
};

describe('hintPlacement', () => {
  it('puts the card under a target in the top half, the arrow at its centre', () => {
    // "+ Записати" in the day header (14.1).
    expect(hintPlacement({ ...base, target: { x: 262, y: 160, width: 112, height: 52 } })).toEqual({
      side: 'below',
      offset: 224,
      arrowLeft: 293,
      maxHeight: 556,
    });
  });

  it('puts the card over a target in the bottom half', () => {
    expect(hintPlacement({ ...base, target: { x: 16, y: 600, width: 358, height: 60 } })).toEqual({
      side: 'above',
      offset: 256,
      arrowLeft: 170,
      maxHeight: 540,
    });
  });

  it('keeps the arrow clear of the rounded corners', () => {
    expect(hintPlacement({ ...base, target: { x: 0, y: 100, width: 20, height: 20 } }).arrowLeft).toBe(16);
    expect(hintPlacement({ ...base, target: { x: 370, y: 100, width: 20, height: 20 } }).arrowLeft).toBe(324);
  });
});
