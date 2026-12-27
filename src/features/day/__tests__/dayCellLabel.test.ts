import { describe, expect, it } from '@jest/globals';

import { dayCellLabel } from '../dayCellLabel';

const plain = { today: false, closed: false, past: false };

describe('dayCellLabel', () => {
  it('names the date, the weekday and today', () => {
    expect(dayCellLabel('2026-12-15', plain)).toBe('15\u00A0грудня, вівторок');
    expect(dayCellLabel('2026-12-15', { ...plain, today: true })).toBe('15\u00A0грудня, вівторок, сьогодні');
  });

  it('says why a day is off or gone, a closed day first', () => {
    expect(dayCellLabel('2026-12-20', { ...plain, closed: true, past: true })).toBe(
      '20\u00A0грудня, неділя — вихідний',
    );
    expect(dayCellLabel('2026-12-14', { ...plain, past: true })).toBe('14\u00A0грудня, понеділок — минув');
  });
});
