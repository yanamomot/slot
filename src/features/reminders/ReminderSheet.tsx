import { Check } from 'lucide-react-native';
import { useState } from 'react';

import type { ReminderMark } from '@/data/types';
import type { DayRow } from '@/features/day/dayView';
import { serviceLabel } from '@/format/addons';
import { formatTime } from '@/format/date';
import { joinWithDots } from '@/format/text';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';

export type ReminderSheetProps = {
  /** The visit whose call mark is being changed; null keeps the sheet closed. */
  row: DayRow | null;
  onSetReminder: (row: DayRow, reminder: ReminderMark | null) => void;
  onClose: () => void;
};

/** Changes the mark of a reminder call made by mistake, as the mark sheet of the day does for a visit. */
export const ReminderSheet = ({ row, onSetReminder, onClose }: ReminderSheetProps) => {
  // The last visit stays in the sheet while it fades out after row becomes null.
  const [shownRow, setShownRow] = useState(row);
  if (row !== null && row !== shownRow) {
    setShownRow(row);
  }
  if (!shownRow) {
    return null;
  }
  const { appointment, patient, service } = shownRow;
  const choose = (reminder: ReminderMark | null) => {
    onSetReminder(shownRow, reminder);
    onClose();
  };

  return (
    <BottomSheet
      visible={row !== null}
      onClose={onClose}
      title="Пацієнт підтвердив запис?"
      subtitle={`${patient.name}\n${joinWithDots(formatTime(appointment.startsAt), serviceLabel(service.name, appointment.addons))}`}
    >
      <Button label="Так, підтвердив" icon={Check} size="large" onPress={() => choose('confirmed')} />
      <Button label="Не взяв слухавку" variant="outline" size="large" onPress={() => choose('no_answer')} />
      {appointment.reminder !== null && (
        <Button label="Прибрати позначку" variant="soft" onPress={() => choose(null)} />
      )}
      <Button label="Повернутись" variant="muted" onPress={onClose} />
    </BottomSheet>
  );
};
