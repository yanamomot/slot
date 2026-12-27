import { Calendar } from 'lucide-react-native';
import { View } from 'react-native';

import { formatDayAccusative, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';

export type EmptyDayProps = {
  day: DayKey;
  /** A day gone by offers no booking. */
  past: boolean;
};

/** A day with no visits (2.1). */
export const EmptyDay = ({ day, past }: EmptyDayProps) => {
  const { space } = useTheme();
  return (
    <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
      <IconCircle icon={Calendar} size="large" />
      <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
        На цей день записів немає
      </Text>
      {!past && (
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          Можна записати когось на {formatDayAccusative(day)}
        </Text>
      )}
    </View>
  );
};
