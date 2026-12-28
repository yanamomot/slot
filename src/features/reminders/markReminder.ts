import type { useData } from '@/data/store';
import type { useUndo } from '@/data/undo';
import type { ReminderMark } from '@/data/types';
import type { DayRow } from '@/features/day/dayView';
import { surnameOf } from '@/format/text';

const MARK_NAMES: Readonly<Record<ReminderMark, string>> = {
  confirmed: 'Підтвердив',
  no_answer: 'Не взяв слухавку',
};

type ReminderData = Pick<ReturnType<typeof useData>, 'setReminder' | 'restore'> &
  Pick<ReturnType<typeof useUndo>, 'offerUndo'>;

/** Marks the answer to a reminder call, or takes the mark off (null), and offers "Відмінити", which puts
 * the visit back as it was. */
export const markReminder = async (data: ReminderData, row: DayRow, reminder: ReminderMark | null): Promise<void> => {
  if (!(await data.setReminder(row.appointment.id, reminder))) return;
  data.offerUndo({
    text: `${surnameOf(row.patient.name)}: ${reminder === null ? 'позначку прибрано' : `позначено «${MARK_NAMES[reminder]}»`}`,
    detail: null,
    undo: () => data.restore(row.appointment),
  });
};
