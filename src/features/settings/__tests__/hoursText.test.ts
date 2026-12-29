import { describe, expect, it } from '@jest/globals';

import { dailyBreaks, workingHours } from '@/data/demo';
import type { DailyBreak } from '@/data/types';
import { NBSP } from '@/format/text';

import { hoursSummary } from '../hoursText';
import { demoId } from '@/data/demoIds';

const dot = `${NBSP}· `;
const of = (roomId: string) => workingHours.filter((item) => item.roomId === roomId);

describe('hoursSummary (9.1, 10.1, 10.3)', () => {
  it('groups days with the same hours and names the days off', () => {
    expect(hoursSummary(of(demoId('room-endo')), [])).toEqual({
      hours: `Пн–Пт${NBSP}08:00–14:00${dot}Сб${NBSP}09:00–12:00`,
      rest: `Без перерви${dot}Нд${NBSP}вихідний`,
    });
  });

  it('shows two breaks on one day apart from the rest, and two days off', () => {
    const usBreaks = dailyBreaks.filter(({ roomId }) => roomId === demoId('room-us'));
    expect(hoursSummary(of(demoId('room-us')), usBreaks)).toEqual({
      hours: `Пн–Пт${NBSP}09:00–16:00`,
      rest: `Перерви Пн${NBSP}12:30–13:30 і 15:00–15:15${dot}Вт–Пт${NBSP}12:30–13:30${dot}Сб, Нд${NBSP}вихідні`,
    });
  });

  it('says one break in the singular when every day has the same one', () => {
    const breaks = ([1, 2, 3, 4, 5] as const).map((weekday) => ({ weekday, start: '12:30', end: '13:30' }));
    expect(hoursSummary(of(demoId('room-us')), breaks).rest).toBe(
      `Перерва Пн–Пт${NBSP}12:30–13:30${dot}Сб, Нд${NBSP}вихідні`,
    );
  });

  it('groups the days with the same breaks and lists several breaks of a day', () => {
    const breaks: Pick<DailyBreak, 'weekday' | 'start' | 'end'>[] = [
      ...([1, 2, 3] as const).map((weekday) => ({ weekday, start: '12:30', end: '13:30' })),
      { weekday: 4, start: '13:00', end: '13:30' },
      { weekday: 4, start: '10:00', end: '10:15' },
    ];
    expect(hoursSummary(of(demoId('room-us')), breaks).rest).toBe(
      `Перерви Пн–Ср${NBSP}12:30–13:30${dot}Чт${NBSP}10:00–10:15 і 13:00–13:30${dot}Сб, Нд${NBSP}вихідні`,
    );
  });

  it('keeps each day group on the line of its hours', () => {
    const { hours, rest } = hoursSummary(of(demoId('room-endo')), []);
    expect(hours).not.toMatch(/(Пн|Вт|Ср|Чт|Пт|Сб|Нд) \d/);
    expect(rest).not.toMatch(/Нд вихідн/);
  });

  it('lists days apart one by one', () => {
    const hours = of(demoId('room-us')).filter(({ weekday }) => weekday === 1 || weekday === 3);
    expect(hoursSummary(hours, []).hours).toBe(`Пн, Ср${NBSP}09:00–16:00`);
  });
});
