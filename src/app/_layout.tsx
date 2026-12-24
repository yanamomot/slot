import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { TriangleAlert } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';

import { useLocalDatabase } from '@/data/db/useLocalDatabase';
import { DataProvider, useData } from '@/data/store';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { ScreenStack } from '@/ui/ScreenStack';
import { Text } from '@/ui/Text';

// The splash stays until the local database is read, so the first screen opens with its data.
SplashScreen.preventAutoHideAsync().catch((error: unknown) => {
  console.error('Could not keep the splash screen', error);
});

const hideSplash = () => {
  SplashScreen.hideAsync().catch((error: unknown) => {
    console.error('Could not hide the splash screen', error);
  });
};

/** Gives the screens their data once the database is open; a failure goes to the ErrorBoundary,
 * whose "Спробувати ще раз" opens it again. */
const LocalData = ({ children }: { children: ReactNode }) => {
  const local = useLocalDatabase();
  useEffect(() => {
    if (local.status !== 'loading') hideSplash();
  }, [local.status]);
  if (local.status === 'failed') throw local.error;
  if (local.status === 'loading') return null;
  return (
    <DataProvider db={local.db} initial={local.data}>
      {children}
    </DataProvider>
  );
};

/** The phone's database refused a change: nothing changed, and the screen it came from stays. */
const SaveFailedSheet = () => {
  const { saveFailed, dismissSaveFailed } = useData();
  return (
    <BottomSheet
      visible={saveFailed}
      onClose={dismissSaveFailed}
      title="Не вдалося зберегти"
      subtitle="Зміну не записано. Спробуйте ще раз"
    >
      <Button label="Зрозуміло" size="large" onPress={dismissSaveFailed} />
    </BottomSheet>
  );
};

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
      <SaveFailedSheet />
    </>
  );
};

const RootLayout = () => (
  <ThemeProvider>
    <LocalData>
      <ThemedStack />
    </LocalData>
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
    // The database may fail before the first screen, while the splash still covers everything.
    hideSplash();
  }, [error]);

  return (
    <ThemeProvider>
      <CrashScreen retry={retry} />
    </ThemeProvider>
  );
};

export default RootLayout;
