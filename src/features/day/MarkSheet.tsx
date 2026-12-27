import { Check } from 'lucide-react-native';
import { useState } from 'react';

import { serviceLabel } from '@/format/addons';
import { formatShortDate, formatTime, dayKeyOf } from '@/format/date';
import { joinWithDots } from '@/format/text';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';

import type { DayRow } from './dayView';

export type MarkSheetProps = {
  /** The visit whose mark is being changed; null keeps the sheet closed. */
  row: DayRow | null;
  onSetAttended: (row: DayRow, attended: boolean | null) => void;
  onClose: () => void;
};

/** "Пацієнт прийшов?" (7.7): change the mark of a past visit. The title is impersonal
 * because the data has no gender ("Коваль Ірина прийшов?" would read wrong); the name goes below. */
export const MarkSheet = ({ row, onSetAttended, onClose }: MarkSheetProps) => {
  // The last visit stays in the sheet while it fades out after row becomes null.
  const [shownRow, setShownRow] = useState(row);
  if (row !== null && row !== shownRow) {
    setShownRow(row);
  }
  if (!shownRow) {
    return null;
  }
  const { appointment, patient, service } = shownRow;
  const choose = (attended: boolean | null) => {
    onSetAttended(shownRow, attended);
    onClose();
  };

  return (
    <BottomSheet
      visible={row !== null}
      onClose={onClose}
      title="Пацієнт прийшов?"
      subtitle={`${patient.name}\n${joinWithDots(formatShortDate(dayKeyOf(appointment.startsAt)), formatTime(appointment.startsAt), serviceLabel(service.name, appointment.addons))}`}
    >
      <Button label="Прийшов" icon={Check} size="large" onPress={() => choose(true)} />
      <Button label="Не прийшов" variant="dangerOutline" size="large" onPress={() => choose(false)} />
      {appointment.attended !== null && (
        <Button label="Прибрати позначку" variant="soft" onPress={() => choose(null)} />
      )}
      <Button label="Залишити як є" variant="muted" onPress={onClose} />
    </BottomSheet>
  );
};
