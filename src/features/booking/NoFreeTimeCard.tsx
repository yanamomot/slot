import { useIsFocused } from 'expo-router';

import type { NoFreeReason } from '@/data/slots';
import { formatDayAccusative, type DayKey } from '@/format/date';
import { useAnnounce } from '@/hooks/useAnnounce';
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
      return 'Цього дня послуга не вміщається в робочі години кабінету. Виберіть інший день або змініть години в Налаштуваннях.';
    case 'blocked':
      return 'Через закритий час послуга цього дня не вміщається. Виберіть інший день.';
    case 'patient_busy':
      return 'Кабінет вільний лише тоді, коли пацієнт буде на іншій послузі. Виберіть інший день.';
    case 'passed':
      return 'Сьогодні вільний час уже минув';
    case 'full':
      return `${roomName}: цього дня все зайнято`;
  }
};

/** A day with no free time on step 3 and on a move (4.3, 5.3). */
export const NoFreeTimeCard = ({ day, roomName, reason }: NoFreeTimeCardProps) => {
  const { space } = useTheme();
  const title = `У ${formatDayAccusative(day)}, вільного часу немає`;
  const why = reasonText(reason, roomName);
  // Tapping another day leaves TalkBack on the day: the card says itself, so she need not look for it. Only
  // from the screen in front: a step left under «done» or «Час вручну» recomputes after a save.
  const focused = useIsFocused();
  useAnnounce(focused ? `${title}. ${why}` : null);
  return (
    <Card style={{ padding: space.lg, gap: space.sm, alignItems: 'center' }}>
      <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
        {why}
      </Text>
    </Card>
  );
};
