import { WEEKDAYS, type DailyBreak, type Weekday, type WorkingHours } from '@/data/types';
import { joinWithDots, NBSP } from '@/format/text';

// The hours of a room in two short lines (9.1, 10.1, 10.3): "Пн–Пт 08:00–14:00 · Сб 09:00–12:00",
// then the breaks and the days off, "Перерва Пн–Пт 12:00–12:30 · Сб, Нд вихідні".

export const WEEKDAY_SHORT: Readonly<Record<Weekday, string>> = {
  1: 'Пн',
  2: 'Вт',
  3: 'Ср',
  4: 'Чт',
  5: 'Пт',
  6: 'Сб',
  7: 'Нд',
};

/** The full names, for TalkBack where the screen shows the short ones. */
export const WEEKDAY_NAME: Readonly<Record<Weekday, string>> = {
  1: 'Понеділок',
  2: 'Вівторок',
  3: 'Середа',
  4: 'Четвер',
  5: 'П’ятниця',
  6: 'Субота',
  7: 'Неділя',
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

type Span = { start: string; end: string };

const spanText = ({ start, end }: Span) => `${start}–${end}`;

/** The days in groups of the same text, in weekday order: "Пн–Пт 09:00–15:00". A no-break space keeps
 * each group on the line of its hours: a wrapped "· Сб" / "09:00–12:00" leaves the hours without a day. */
const grouped = (textOf: (day: Weekday) => string | null): string[] => {
  const groups: { text: string; days: Weekday[] }[] = [];
  for (const day of WEEKDAYS) {
    const text = textOf(day);
    if (text === null) continue;
    const group = groups.find((candidate) => candidate.text === text);
    if (group) group.days.push(day);
    else groups.push({ text, days: [day] });
  }
  return groups.map(({ text, days }) => `${daysText(days)}${NBSP}${text}`);
};

/** The working days grouped by equal hours, then the breaks grouped by day the same way, and the days
 * off. Breaks of a day off are not counted. */
export const hoursSummary = (
  hours: readonly Pick<WorkingHours, 'weekday' | 'start' | 'end'>[],
  breaks: readonly Pick<DailyBreak, 'weekday' | 'start' | 'end'>[],
): HoursSummary => {
  const byDay = new Map(hours.map((item) => [item.weekday, item]));
  const breaksOf = (day: Weekday) =>
    byDay.has(day) ? breaks.filter((item) => item.weekday === day).sort((a, b) => a.start.localeCompare(b.start)) : [];
  const breakGroups = grouped((day) => {
    const list = breaksOf(day);
    // "і" before the last one, so the commas between days and between times are not mixed up.
    const spans = list.map(spanText);
    const last = spans.pop();
    return last === undefined ? null : spans.length === 0 ? last : `${spans.join(', ')} і ${last}`;
  });
  const several = WEEKDAYS.some((day) => breaksOf(day).length > 1);
  const off = WEEKDAYS.filter((day) => !byDay.has(day));
  const offText = off.length === 0 ? null : `${daysText(off)}${NBSP}${off.length === 1 ? 'вихідний' : 'вихідні'}`;
  return {
    hours: joinWithDots(
      ...grouped((day) => {
        const item = byDay.get(day);
        return item ? spanText(item) : null;
      }),
    ),
    rest: joinWithDots(
      breakGroups.length === 0 ? 'Без перерви' : `${several ? 'Перерви' : 'Перерва'} ${joinWithDots(...breakGroups)}`,
      ...(offText ? [offText] : []),
    ),
  };
};
