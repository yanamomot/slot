import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Card } from './Card';
import { useWheelRow, WHEEL_ROWS_AROUND } from './Wheel';

export type WheelCardProps = {
  /** Wheels side by side, with their unit labels ("год", "хв") or a ":" between them. */
  children: ReactNode;
};

/** A card of wheels with one band behind the picked row of all of them (4.2, 9.2). */
export const WheelCard = ({ children }: WheelCardProps) => {
  const { colors, radius, space } = useTheme();
  const row = useWheelRow();
  return (
    <Card style={{ paddingVertical: space.sm, paddingHorizontal: space.xl }}>
      <View
        style={{
          position: 'absolute',
          left: space.sm,
          right: space.sm,
          top: space.sm + row * WHEEL_ROWS_AROUND,
          height: row,
          borderRadius: radius.sm,
          backgroundColor: colors.surfaceMuted,
        }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>{children}</View>
    </Card>
  );
};
