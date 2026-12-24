import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme';

export type CardProps = {
  children: ReactNode;
  /** The card of what is happening now: a thick primary border. */
  highlighted?: boolean;
  /** Layout only (padding, gap); the look comes from the card. */
  style?: StyleProp<ViewStyle>;
};

/** White block with a 1 px border: a visit, a group of visits, a list. */
export const Card = ({ children, highlighted = false, style }: CardProps) => {
  const { colors, radius, space } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: highlighted ? radius.lg : radius.md,
          borderWidth: highlighted ? space.xxs : space.hairline,
          borderColor: highlighted ? colors.primaryRing : colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};
