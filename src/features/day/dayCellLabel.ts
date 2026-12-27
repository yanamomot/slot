import { formatDayMonth, formatWeekday, type DayKey } from '@/format/date';

type DayCellMarks = { today: boolean; closed: boolean; past: boolean };

/** "15 грудня, вівторок, сьогодні": what TalkBack reads for a day cell, where the ring and the weekday
 * column are not heard. */
export const dayCellLabel = (day: DayKey, { today, closed, past }: DayCellMarks): string => {
  const status = closed ? ' — вихідний' : past ? ' — минув' : '';
  return `${formatDayMonth(day)}, ${formatWeekday(day)}${today ? ', сьогодні' : ''}${status}`;
};
