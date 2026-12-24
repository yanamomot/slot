import { Pressable } from 'react-native';

import type { ClockTime } from '@/data/types';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

export type TimeChipProps = {
  time: ClockTime;
  selected: boolean;
  onPress: () => void;
};

/** One free time on step 3 (2.4): outlined, or filled when it is the picked one. Fills its grid cell. */
export const TimeChip = ({ time, selected, onPress }: TimeChipProps) => {
  const { colors, size, radius, space } = useTheme();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: selected ? colors.primaryRing : colors.primarySoft }}
      style={{
        flexGrow: 1,
        minHeight: size.control,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: selected ? colors.primary : colors.surface,
        borderWidth: space.xxs,
        borderColor: selected ? colors.primary : colors.primaryBorder,
      }}
    >
      <Text variant="emphasis" weight="bold" color={selected ? 'onPrimary' : 'primaryText'}>
        {time}
      </Text>
    </Pressable>
  );
};
