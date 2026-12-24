import { nextWorkingDay, rowsOfDay, type DayData, type DayRow } from '@/features/day/dayView';
import { dayKeyOf, type DayKey } from '@/format/date';

// "Обдзвонити на завтра": the visits of the next working day and how many have confirmed.

export type RemindersView = {
  day: DayKey;
  rows: DayRow[];
  confirmed: number;
};

/** Null when no room works on any day ahead: there is nobody to call. */
export const buildRemindersView = (data: DayData): RemindersView | null => {
  const day = nextWorkingDay(data, dayKeyOf(data.now));
  if (day === null) return null;
  const rows = rowsOfDay(data, day);
  const confirmed = rows.filter((row) => row.appointment.reminder === 'confirmed').length;
  return { day, rows, confirmed };
};
