import { nextWorkingDay, rowsOfDay, type DayData, type DayRow } from '@/features/day/dayView';
import { dayKeyOf, type DayKey } from '@/format/date';

// "Обдзвонити на завтра": the visits of the next working day and how many have confirmed.

export type RemindersView = {
  day: DayKey;
  rows: DayRow[];
  confirmed: number;
};

export const buildRemindersView = (data: DayData): RemindersView => {
  const day = nextWorkingDay(data, dayKeyOf(data.now));
  const rows = rowsOfDay(data, day);
  const confirmed = rows.filter((row) => row.appointment.reminder === 'confirmed').length;
  return { day, rows, confirmed };
};
