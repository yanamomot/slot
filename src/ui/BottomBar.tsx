import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';

export type BottomBarProps = {
  children: ReactNode;
  /** Between stacked buttons: md under a large primary button with a second large one, sm otherwise. */
  gap?: 'sm' | 'md';
};

/** The actions fixed under a screen's scroll, clear of the system navigation bar. */
export const BottomBar = ({ children, gap = 'sm' }: BottomBarProps) => {
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        gap: space[gap],
        paddingHorizontal: space.lg,
        paddingTop: space.md,
        paddingBottom: insets.bottom + space.xl,
      }}
    >
      {children}
    </View>
  );
};
