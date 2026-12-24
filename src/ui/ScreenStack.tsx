import { Stack } from 'expo-router';

import { useTheme } from '@/theme/theme';

/** A stack of screens on the app's background, each drawing its own header (ScreenHeader). */
export const ScreenStack = () => {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
};
