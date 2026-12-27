import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

export type StepProgressProps = {
  /** 1-based number of the step on screen. */
  step: number;
  total: number;
};

/** The segments under the header of a booking step: the current step and the ones before it are filled. */
export const StepProgress = ({ step, total }: StepProgressProps) => {
  const { colors, radius, space } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Крок ${step} з ${total}`}
      accessibilityValue={{ min: 1, max: total, now: step }}
      style={{ flexDirection: 'row', gap: space.sm }}
    >
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          style={{
            flex: 1,
            height: space.sm,
            borderRadius: radius.full,
            backgroundColor: index < step ? colors.primaryRing : colors.border,
          }}
        />
      ))}
    </View>
  );
};
