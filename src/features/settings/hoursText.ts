import type { DailyBreak, Weekday, WorkingHours } from '@/data/types';
import { joinWithDots } from '@/format/text';

// The hours of a room in two short lines (9.1, 10.1, 10.3): "Пн–Пт 08:00–14:00 · Сб 09:00–12:00",
// then the break and the days off, "Обід 12:00–12:30 · Сб, Нд вихідні".

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const WEEKDAY_SHORT: Readonly<Record<Weekday, string>> = {
  1: 'Пн',
  2: 'Вт',
  3: 'Ср',
  4: 'Чт',
  5: 'Пт',
  6: 'Сб',
  7: 'Нд',
};

/** "Пн–Пт" for three days in a row or more, "Сб, Нд" for two, "Сб" for one. */
const daysText = (days: readonly Weekday[]): string => {
  const runs: Weekday[][] = [];
  for (const day of days) {
    const run = runs[runs.length - 1];
    if (run && run[run.length - 1] === day - 1) run.push(day);
    else runs.push([day]);
  }
  return runs
    .map((run) => {
      const first = run[0];
      const last = run[run.length - 1];
      if (first === undefined || last === undefined) throw new Error('An empty run of days');
      return run.length >= 3
        ? `${WEEKDAY_SHORT[first]}–${WEEKDAY_SHORT[last]}`
        : run.map((day) => WEEKDAY_SHORT[day]).join(', ');
    })
    .join(', ');
};

export type HoursSummary = { hours: string; rest: string };

/** The working days grouped by equal hours, then the break and the days off. */
export const hoursSummary = (
  hours: readonly Pick<WorkingHours, 'weekday' | 'start' | 'end'>[],
  dailyBreak: Pick<DailyBreak, 'start' | 'end'> | undefined,
): HoursSummary => {
  const byDay = new Map(hours.map((item) => [item.weekday, item]));
  const groups: { span: string; days: Weekday[] }[] = [];
  for (const day of WEEKDAYS) {
    const item = byDay.get(day);
    if (!item) continue;
    const span = `${item.start}–${item.end}`;
    const group = groups.find((candidate) => candidate.span === span);
    if (group) group.days.push(day);
    else groups.push({ span, days: [day] });
  }
  const off = WEEKDAYS.filter((day) => !byDay.has(day));
  const offText = off.length === 0 ? null : `${daysText(off)} ${off.length === 1 ? 'вихідний' : 'вихідні'}`;
  return {
    hours: joinWithDots(...groups.map(({ span, days }) => `${daysText(days)} ${span}`)),
    rest: joinWithDots(
      dailyBreak ? `Обід ${dailyBreak.start}–${dailyBreak.end}` : 'Без перерви',
      ...(offText ? [offText] : []),
    ),
  };
};
