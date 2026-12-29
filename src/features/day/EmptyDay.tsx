import { Calendar, Plus } from '@/ui/icons';
import { View } from 'react-native';

import { formatDayAccusative, type DayKey } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';

import { ClosureRow } from './BreakRow';
import type { ClosureItem } from './dayView';

export type EmptyDayProps = {
  day: DayKey;
  /** A day gone by offers no booking. */
  past: boolean;
  /** The closed time of the day, listed above the message. */
  closures: readonly ClosureItem[];
  /** Every shown room is closed for the whole day, so no one is offered it. */
  closedWhole: boolean;
  /** No shown room works on this weekday: it says so instead of offering a booking. */
  dayOff: boolean;
  /** The day has visits, but all of them are in rooms the filter leaves out. */
  filtered: { roomName: string; hidden: number; onShowAll: () => void } | null;
  /** Opens step 1 on this day; null while there is nothing to book. */
  onBook: (() => void) | null;
};

/** A day with no visits (2.1), in the chosen room or at all. */
export const EmptyDay = ({ day, past, closures, closedWhole, dayOff, filtered, onBook }: EmptyDayProps) => {
  const open = !filtered && !past && !closedWhole && !dayOff;
  const { space } = useTheme();
  return (
    <View style={{ flexGrow: 1, paddingHorizontal: space.lg, gap: space.sm }}>
      {closures.map((item) => (
        <ClosureRow key={item.id} item={item} />
      ))}
      <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.sm }}>
        <IconCircle icon={Calendar} size="large" />
        <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
          {filtered ? `У кабінеті «${filtered.roomName}» записів немає` : 'На цей день записів немає'}
        </Text>
        {filtered && (
          <>
            <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
              В інших кабінетах: {countAppointments(filtered.hidden)}
            </Text>
            <Button label="Показати всі" variant="soft" onPress={filtered.onShowAll} />
          </>
        )}
        {!filtered && !past && dayOff && (
          <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
            Це вихідний день
          </Text>
        )}
        {open && (
          <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
            Можна записати когось на {formatDayAccusative(day)}
          </Text>
        )}
        {open && onBook && <Button label="Записати" icon={Plus} onPress={onBook} />}
      </View>
    </View>
  );
};
