import type { NoFreeReason } from '@/data/slots';
import { formatDayAccusative, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';

export type NoFreeTimeCardProps = {
  day: DayKey;
  roomName: string;
  reason: NoFreeReason;
};

const reasonText = (reason: NoFreeReason, roomName: string): string => {
  switch (reason) {
    case 'closed':
      return 'Цього дня кабінет не працює';
    case 'too_long':
      return 'Послуга не вміщається в робочий час кабінету';
    case 'blocked':
      return 'Через закритий час цього дня записати не можна';
    case 'patient_busy':
      return 'У вільний час цього дня пацієнт уже записаний на інші послуги';
    case 'passed':
      return 'Сьогодні вільний час уже минув';
    case 'full':
      return `${roomName}: цього дня все зайнято`;
  }
};

/** A day with no free time on step 3 and on a move (4.3, 5.3). */
export const NoFreeTimeCard = ({ day, roomName, reason }: NoFreeTimeCardProps) => {
  const { space } = useTheme();
  return (
    <Card style={{ padding: space.lg, gap: space.sm, alignItems: 'center' }}>
      <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
        У {formatDayAccusative(day)}, вільного часу немає
      </Text>
      <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
        {reasonText(reason, roomName)}
      </Text>
    </Card>
  );
};
