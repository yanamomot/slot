import { formatDayAccusative, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';

export type NoFreeTimeCardProps = {
  day: DayKey;
  roomName: string;
  /** The room does not work that day (a day off or a closure), rather than being fully booked. */
  closed: boolean;
};

/** A day with no free time on step 3 and on a move (4.3, 5.3). */
export const NoFreeTimeCard = ({ day, roomName, closed }: NoFreeTimeCardProps) => {
  const { space } = useTheme();
  return (
    <Card style={{ padding: space.lg, gap: space.sm, alignItems: 'center' }}>
      <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
        У {formatDayAccusative(day)}, вільного часу немає
      </Text>
      <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
        {closed ? 'Цього дня кабінет не працює' : `${roomName}: цього дня все зайнято`}
      </Text>
    </Card>
  );
};
