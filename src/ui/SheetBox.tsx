import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

export type SheetBoxProps = {
  /** plain: what the action touches (6.1, 9.4, 9.7, 12.2); warning: visits that are in the way (10.5, 11.3). */
  tone?: 'plain' | 'warning';
  /** Text lines; the caller picks their weight. */
  children: ReactNode;
};

/** A tinted block in a BottomSheet between the title and the actions. */
export const SheetBox = ({ tone = 'plain', children }: SheetBoxProps) => {
  const { colors, radius, space } = useTheme();
  const warning = tone === 'warning';

  return (
    <View
      style={{
        gap: warning ? space.sm : space.xs,
        paddingVertical: warning ? space.md : space.lg,
        paddingHorizontal: space.lg,
        borderRadius: radius.md,
        borderWidth: warning ? space.hairline : 0,
        borderColor: colors.warningBorder,
        backgroundColor: warning ? colors.warningSoft : colors.bg,
      }}
    >
      {children}
    </View>
  );
};
