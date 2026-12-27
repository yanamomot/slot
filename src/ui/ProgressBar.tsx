import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

export type ProgressBarProps = {
  done: number;
  total: number;
  /** What the bar counts, read aloud with the numbers. */
  accessibilityLabel: string;
};

export const ProgressBar = ({ done, total, accessibilityLabel }: ProgressBarProps) => {
  const { colors, radius, space } = useTheme();
  const share = total === 0 ? 0 : Math.min(done / total, 1);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={{ height: space.sm, borderRadius: radius.full, backgroundColor: colors.border, overflow: 'hidden' }}
    >
      <View style={{ width: `${share * 100}%`, height: '100%', backgroundColor: colors.primaryRing }} />
    </View>
  );
};
