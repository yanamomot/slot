import type { Appointment } from '@/data/types';
import { dayKeyOf, formatAt, formatTime, formatWeekdayAccusative } from '@/format/date';
import { NBSP } from '@/format/text';

// One-letter words ("у", "а") stay with the next word, so a line never ends with one.
/** What to say on the phone after booking (2.6): "Чекаємо вас у вівторок об 11:00, а потім об 11:45". */
export const sayOnPhone = (visits: readonly Appointment[]): string => {
  const parts = [...visits]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((visit, index, sorted) => {
      const day = dayKeyOf(visit.startsAt);
      const at = formatAt(formatTime(visit.startsAt));
      const before = sorted[index - 1];
      return before && dayKeyOf(before.startsAt) === day ? at : `у${NBSP}${formatWeekdayAccusative(day)} ${at}`;
    });
  return `Чекаємо вас ${parts.join(`, а${NBSP}потім `)}`;
};
