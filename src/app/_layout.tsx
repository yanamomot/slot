import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { DataProvider } from '@/data/store';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { ScreenStack } from '@/ui/ScreenStack';

const ThemedStack = () => {
  const { scheme, colors } = useTheme();

  // The window behind the screens (seen during transitions and under the system bars).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch((error: unknown) => {
      console.error('Could not set the system background colour', error);
    });
  }, [colors.bg]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ScreenStack />
    </>
  );
};

const RootLayout = () => (
  <ThemeProvider>
    <DataProvider>
      <ThemedStack />
    </DataProvider>
  </ThemeProvider>
);

export default RootLayout;
