import { Calendar } from 'lucide-react-native';
import { View } from 'react-native';

import { formatDayAccusative, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

export type EmptyDayProps = {
  day: DayKey;
  /** A day gone by offers no booking. */
  past: boolean;
};

/** A day with no visits (2.1). */
export const EmptyDay = ({ day, past }: EmptyDayProps) => {
  const { colors, size, radius, space } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
      <View
        style={{
          width: size.controlLarge,
          height: size.controlLarge,
          borderRadius: radius.full,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Calendar size={size.icon} color={colors.primaryText} />
      </View>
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
