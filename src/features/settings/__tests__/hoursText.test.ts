import { describe, expect, it } from '@jest/globals';

import { dailyBreaks, workingHours } from '@/data/demo';
import { NBSP } from '@/format/text';

import { hoursSummary } from '../hoursText';
import { demoId } from '@/data/demoIds';

const dot = `${NBSP}· `;
const of = (roomId: string) => workingHours.filter((item) => item.roomId === roomId);

describe('hoursSummary (9.1, 10.1, 10.3)', () => {
  it('groups days with the same hours and names the days off', () => {
    expect(hoursSummary(of(demoId('room-endo')), undefined)).toEqual({
      hours: `Пн–Пт 08:00–14:00${dot}Сб 09:00–12:00`,
      rest: `Без перерви${dot}Нд вихідний`,
    });
  });

  it('shows the break and two days off', () => {
    const usBreak = dailyBreaks.find(({ roomId }) => roomId === demoId('room-us'));
    expect(hoursSummary(of(demoId('room-us')), usBreak)).toEqual({
      hours: 'Пн–Пт 09:00–16:00',
      rest: `Обід 12:30–13:30${dot}Сб, Нд вихідні`,
    });
  });

  it('lists days apart one by one', () => {
    const hours = of(demoId('room-us')).filter(({ weekday }) => weekday === 1 || weekday === 3);
    expect(hoursSummary(hours, undefined).hours).toBe('Пн, Ср 09:00–16:00');
  });
});
