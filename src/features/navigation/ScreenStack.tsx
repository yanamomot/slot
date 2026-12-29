import { Stack } from 'expo-router';
import type { ReactNode } from 'react';

import { ScreenDataProvider } from '@/data/store';
import { useTheme } from '@/theme/theme';

/** A stack of screens on the app's background, each drawing its own header (ScreenHeader) and holding its
 * data while it leaves after a save (`ScreenDataProvider`).
 * `children`: the stack's own screen list, such as the protected screens of the root layout. */
export const ScreenStack = ({ children }: { children?: ReactNode }) => {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}
      screenLayout={({ children: screen }) => <ScreenDataProvider>{screen}</ScreenDataProvider>}
    >
      {children}
    </Stack>
  );
};
