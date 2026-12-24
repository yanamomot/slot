import type { ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { TriangleAlert } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';

import { DataProvider } from '@/data/store';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { ScreenStack } from '@/ui/ScreenStack';
import { Text } from '@/ui/Text';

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

const CrashScreen = ({ retry }: Pick<ErrorBoundaryProps, 'retry'>) => {
  const { scheme, colors, space } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
        <IconCircle icon={TriangleAlert} size="large" color="warningText" background="warningSoft" />
        <Text variant="title" weight="bold" accessibilityRole="header" style={{ textAlign: 'center' }}>
          Щось пішло не так
        </Text>
      </View>
      <BottomBar>
        <Button
          label="Спробувати ще раз"
          variant="primary"
          size="large"
          onPress={() => {
            retry().catch((error: unknown) => {
              console.error('Could not render the app again', error);
            });
          }}
        />
      </BottomBar>
    </View>
  );
};

/**
 * Any error a screen throws while it draws lands here instead of closing the app (Expo Router's
 * ErrorBoundary of the root layout). It sits above the providers, so it brings its own theme.
 * The separate states of row 13 (no internet, a failed restore) arrive at stage 10.
 */
export const ErrorBoundary = ({ error, retry }: ErrorBoundaryProps) => {
  useEffect(() => {
    console.error('A screen failed to draw', error);
  }, [error]);

  return (
    <ThemeProvider>
      <CrashScreen retry={retry} />
    </ThemeProvider>
  );
};

export default RootLayout;
