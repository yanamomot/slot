import { Copy } from 'lucide-react-native';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { WEEKDAYS, type Weekday } from '@/data/types';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { CheckOption } from '@/ui/CheckOption';
import { DisabledReason } from '@/ui/DisabledReason';
import { Grid } from '@/ui/Grid';
import { Text } from '@/ui/Text';

import { WEEKDAY_NAME, WEEKDAY_SHORT } from './hoursText';
import { copyAllowed, type CopyWhat, type RoomDraft } from './room';

export type CopyDaySheetProps = {
  visible: boolean;
  draft: RoomDraft;
  /** The day copied from; a working day. */
  from: Weekday;
  onCopy: (to: readonly Weekday[], what: CopyWhat) => void;
  onClose: () => void;
};

const DAY_COLUMNS = 3;

/** "Копіювати" of one day on "Години роботи" (10.2): the other days to copy it to and what to take. A day
 * that cannot take the copy (breaks alone to a day off) is muted. Nothing is saved until the room is. */
export const CopyDaySheet = ({ visible, draft, from, onCopy, onClose }: CopyDaySheetProps) => {
  const [days, setDays] = useState<readonly Weekday[]>([]);
  const [what, setWhat] = useState<CopyWhat>({ hours: true, breaks: true });
  const hours = draft.hours[from];
  const breaks = draft.breaks[from] ?? [];
  const picked = days.filter((day) => copyAllowed(draft, day, what));
  // Why "Копіювати" is grey: nothing to take, or no day to take it to.
  const blocker = !what.hours && !what.breaks ? 'Виберіть, що копіювати' : picked.length === 0 ? 'Виберіть дні' : null;
  const toggle = (day: Weekday) => setDays(days.includes(day) ? days.filter((item) => item !== day) : [...days, day]);
  const close = () => {
    setDays([]);
    setWhat({ hours: true, breaks: true });
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={close} title={`${WEEKDAY_SHORT[from]}: копіювати на інші дні`}>
      <Text weight="semibold">Що копіювати</Text>
      <CheckOption
        label="Години"
        hint={hours ? `${hours.start}–${hours.end}` : undefined}
        checked={what.hours}
        onPress={() => setWhat({ ...what, hours: !what.hours })}
      />
      <CheckOption
        label={breaks.length === 1 ? 'Перерва' : breaks.length === 0 ? 'Перерви' : `Перерви (${breaks.length})`}
        hint={breaks.length === 0 ? 'Немає' : breaks.map((item) => `${item.start}–${item.end}`).join(', ')}
        checked={what.breaks}
        onPress={() => setWhat({ ...what, breaks: !what.breaks })}
      />
      <Text weight="semibold">На які дні</Text>
      <Grid
        items={WEEKDAYS.filter((day) => day !== from)}
        columns={DAY_COLUMNS}
        gap="sm"
        keyOf={String}
        renderItem={(day) => (
          <CheckOption
            label={WEEKDAY_SHORT[day]}
            accessibilityLabel={WEEKDAY_NAME[day]}
            checked={picked.includes(day)}
            disabled={!copyAllowed(draft, day, what)}
            onPress={() => toggle(day)}
          />
        )}
      />
      {!what.hours && WEEKDAYS.some((day) => day !== from && !copyAllowed(draft, day, what)) && (
        <Text variant="caption" color="textMuted">
          Якщо копіювати лише перерви, вибрати можна тільки робочі дні.
        </Text>
      )}
      {blocker !== null && <DisabledReason reason={blocker} />}
      <Button
        label="Копіювати"
        icon={Copy}
        size="large"
        disabledOn="surface"
        disabled={blocker !== null}
        onPress={() => {
          onCopy(picked, what);
          // The sheet closes over the result, which is not on screen to be read.
          AccessibilityInfo.announceForAccessibility('Скопійовано');
          close();
        }}
      />
      <Button label="Не копіювати" variant="outline" size="large" onPress={close} />
    </BottomSheet>
  );
};
