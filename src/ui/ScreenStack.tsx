import { Stack } from 'expo-router';
import type { ReactNode } from 'react';

import { useTheme } from '@/theme/theme';

/** A stack of screens on the app's background, each drawing its own header (ScreenHeader).
 * `children`: the stack's own screen list, such as the protected screens of the root layout. */
export const ScreenStack = ({ children }: { children?: ReactNode }) => {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>{children}</Stack>;
};
