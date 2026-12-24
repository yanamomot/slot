import { View } from 'react-native';

import type { ClockTime } from '@/data/types';
import { formatDayAccusative, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Grid } from '@/ui/Grid';
import { Text } from '@/ui/Text';

import { TimeChip } from './TimeChip';

const COLUMNS = 3;

export type FreeTimesProps = {
  day: DayKey;
  times: readonly ClockTime[];
  selected: ClockTime | null;
  onPick: (time: ClockTime) => void;
};

/** "Вільний час у вівторок, 15 грудня" and its times, three a row (2.4, 5.3). */
export const FreeTimes = ({ day, times, selected, onPick }: FreeTimesProps) => {
  const { space } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
      <Text variant="caption" weight="semibold" color="textMuted">
        Вільний час у {formatDayAccusative(day)}
      </Text>
      <Grid
        items={times}
        columns={COLUMNS}
        gap="sm"
        keyOf={(time) => time}
        renderItem={(time) => <TimeChip time={time} selected={time === selected} onPress={() => onPick(time)} />}
      />
    </View>
  );
};
