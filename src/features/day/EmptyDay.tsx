import { Calendar } from 'lucide-react-native';
import { View } from 'react-native';

import { formatDayAccusative, type DayKey } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';

export type EmptyDayProps = {
  day: DayKey;
  /** A day gone by offers no booking. */
  past: boolean;
  /** The day has visits, but all of them are in rooms the filter leaves out. */
  filtered: { roomName: string; hidden: number; onShowAll: () => void } | null;
};

/** A day with no visits (2.1), in the chosen room or at all. */
export const EmptyDay = ({ day, past, filtered }: EmptyDayProps) => {
  const { space } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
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
      {!filtered && !past && (
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          Можна записати когось на {formatDayAccusative(day)}
        </Text>
      )}
    </View>
  );
};
