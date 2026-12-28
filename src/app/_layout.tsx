import * as Sentry from '@sentry/react-native';
import { Stack, useSegments, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { TriangleAlert } from 'lucide-react-native';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Modal, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UNDO_TOAST_SEC } from '@/config';

import { useLocalDatabase } from '@/data/db/useLocalDatabase';
import { ClockProvider } from '@/data/clock';
import { CallsProvider } from '@/features/calls/CallsProvider';
import { dismissFailedDial, useFailedDial } from '@/features/calls/dial';
import { reportError } from '@/features/crashes/reportProblem';
import { startCrashReporting } from '@/features/crashes/crashReporting';
import { DataProvider, useData } from '@/data/store';
import { UndoProvider, useUndo } from '@/data/undo';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { clearPhone, forgetWipeOwed, isWipeOwed } from '@/features/auth/clearPhone';
import { formatPhone } from '@/format/phone';
import { writeSavedChange } from '@/features/settings/savedChange';
import { RestoreScreen } from '@/features/sync/RestoreScreen';
import { SyncProvider, useSync } from '@/features/sync/SyncProvider';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { ScreenStack } from '@/ui/ScreenStack';
import { Text } from '@/ui/Text';
import { ToastAreaProvider, useToastArea } from '@/ui/toastArea';
import { toastBottom } from '@/ui/toastPlacement';
import { UndoToast } from '@/ui/UndoToast';

startCrashReporting();

// The splash stays until the session and the local database are read, so the first screen opens with its data.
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
    <UndoProvider>
      <DataProvider db={local.db} initial={local.data} restored={local.restored}>
        {children}
      </DataProvider>
    </UndoProvider>
  );
};

/** The phone's database refused a change: nothing changed, the screen it came from stays with what she
 * typed, and "Спробувати ще раз" tries the same change again. Refused again, the report is offered: the
 * error log in it says why. Closing gives the change up, and the button says so. */
const SaveFailedSheet = () => {
  const { saveFailed, saveFailedAgain, retrySave, dismissSaveFailed } = useData();
  const { sendReport } = useSync();
  return (
    <BottomSheet
      visible={saveFailed}
      onClose={dismissSaveFailed}
      title="Не вдалося зберегти на телефоні"
      subtitle="Зміну не збережено. Спробуйте ще раз. Якщо не вийде, надішліть звіт Яні."
    >
      <Button label="Спробувати ще раз" variant="primary" size="large" onPress={retrySave} />
      {saveFailedAgain && <Button label="Надіслати звіт" variant="outline" size="large" onPress={sendReport} />}
      <Button label="Закрити без збереження" variant="outline" size="large" onPress={dismissSaveFailed} />
    </BottomSheet>
  );
};

/** The records did not leave the phone after a sign-out (`clearPhone`): tried at once, then offered again
 * over the sign-in screen, also after a restart, until it goes through. */
const ClearPhoneSheet = () => {
  const { state } = useAuth();
  const { wipeLocal } = useData();
  const { forget, sendReport } = useSync();
  const [failed, setFailed] = useState(false);
  const signedOut = state.kind === 'signedOut';
  const signedIn = state.kind === 'signedIn';
  const clear = () => {
    void clearPhone({
      wipe: wipeLocal,
      forgetSession: () => {
        forget();
        writeSavedChange(null);
      },
    }).then((cleared) => setFailed(!cleared));
  };
  const clearIfOwed = useEffectEvent(() => {
    if (isWipeOwed()) clear();
  });
  useEffect(() => {
    if (signedOut) clearIfOwed();
  }, [signedOut]);
  useEffect(() => {
    if (signedIn) forgetWipeOwed();
  }, [signedIn]);
  return (
    <BottomSheet
      visible={failed && signedOut}
      onClose={() => setFailed(false)}
      title="Не вдалося прибрати записи з телефона"
      subtitle="Записи ще є на цьому телефоні. Спробуйте ще раз. Якщо не вийде, надішліть звіт Яні."
    >
      <Button
        label="Спробувати ще раз"
        variant="primary"
        size="large"
        onPress={() => {
          setFailed(false);
          clear();
        }}
      />
      <Button label="Надіслати звіт" variant="outline" size="large" onPress={sendReport} />
    </BottomSheet>
  );
};

/** Signed in and past the permissions (`inApp`), and with the records on the phone too (`app`). */
const useAppOpen = (): { inApp: boolean; app: boolean } => {
  const { state } = useAuth();
  const { restored } = useData();
  const inApp = state.kind === 'signedIn' && !state.welcome;
  // An empty phone shows only the restore until the cloud's records are in (13.4, 13.11).
  return { inApp, app: inApp && restored };
};

/** The dialer did not open: the number to dial by hand. */
const DialFailedSheet = () => {
  const phoneE164 = useFailedDial();
  return (
    <BottomSheet
      visible={phoneE164 !== null}
      onClose={dismissFailedDial}
      title="Не вдалося відкрити набір номера"
      subtitle={phoneE164 === null ? undefined : `Наберіть номер вручну: ${formatPhone(phoneE164)}`}
    >
      <Button label="Зрозуміло" variant="primary" size="large" onPress={dismissFailedDial} />
    </BottomSheet>
  );
};

/**
 * Which screens exist for who is signed in: the sign-in screen (1.1, with 13.2 and 13.3) for no one, the
 * permissions (1.2) right after a sign-in, the restore on an empty phone, then the app. A screen whose guard turns false while it shows
 * gives way to the one now open, with no navigation code. Every top-level route is listed here, the dev
 * ones too: a route left open would be the one the stack falls back to after a sign-in.
 */
const GuardedStack = () => {
  const { state } = useAuth();
  const { restored } = useData();
  const { inApp, app } = useAppOpen();
  return (
    <ScreenStack>
      <Stack.Protected guard={state.kind === 'signedOut'}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={state.kind === 'signedIn' && state.welcome}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={inApp && !restored}>
        <Stack.Screen name="restore" />
      </Stack.Protected>
      <Stack.Protected guard={app}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="account" />
        <Stack.Screen name="book/[day]" />
        <Stack.Screen name="clinic" />
        <Stack.Screen name="pick-day" />
        <Stack.Screen name="reminders" />
        <Stack.Screen name="visit/[id]" />
        <Stack.Screen name="dev/clock" />
        <Stack.Screen name="dev/hints" />
        <Stack.Screen name="dev/reset" />
        <Stack.Screen name="dev/restore" />
        <Stack.Screen name="dev/sync" />
        <Stack.Screen name="dev/auto-sync" />
        <Stack.Screen name="dev/ui-kit" />
      </Stack.Protected>
    </ScreenStack>
  );
};

/** The "Відмінити" toast (5.5) over whatever screen is open, so a change made anywhere can be taken back. */
const UndoToastHost = () => {
  const { undoOffer, dismissUndo } = useUndo();
  const { app } = useAppOpen();
  const { font, size, space } = useTheme();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const { barHeight, setToastHeight } = useToastArea();
  if (!app || !undoOffer) return null;
  return (
    <View
      onLayout={(event) => setToastHeight(event.nativeEvent.layout.height)}
      style={{
        position: 'absolute',
        left: space.lg,
        right: space.lg,
        bottom: toastBottom(
          segments,
          size,
          space,
          insets.bottom,
          font.size.caption * font.lineHeight.body * fontScale,
          barHeight,
        ),
      }}
    >
      {/* A new offer restarts its time. */}
      <UndoToast
        key={undoOffer.key}
        text={undoOffer.text}
        detail={undoOffer.detail}
        seconds={UNDO_TOAST_SEC}
        onUndo={undoOffer.undo}
        onEnd={dismissUndo}
      />
    </View>
  );
};

/** A full reload that holds the phone for long: 13.4 over whatever screen is open, which stays under it.
 * A Modal is its own window, so neither TalkBack nor Back reaches that screen meanwhile. */
const ReloadCover = () => {
  const { reload } = useSync();
  return (
    <Modal
      visible={reload !== null}
      statusBarTranslucent
      navigationBarTranslucent
      // Back does nothing: the cover goes away by itself once the records are in.
      onRequestClose={() => undefined}
    >
      {reload !== null && (
        <RestoreScreen
          restore={{ kind: 'running', progress: reload }}
          onRetry={() => undefined}
          onReport={() => undefined}
        />
      )}
    </Modal>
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
      <ToastAreaProvider>
        <GuardedStack />
        <UndoToastHost />
      </ToastAreaProvider>
      <ReloadCover />
      <SaveFailedSheet />
      <ClearPhoneSheet />
      <DialFailedSheet />
    </>
  );
};

const RootLayout = () => (
  <ThemeProvider>
    <ClockProvider>
      <CallsProvider>
        <AuthProvider>
          <LocalData>
            <SyncProvider>
              <ThemedStack />
            </SyncProvider>
          </LocalData>
        </AuthProvider>
      </CallsProvider>
    </ClockProvider>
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
        <Text color="textMuted" style={{ textAlign: 'center' }}>
          Збережені записи не губляться. Натисніть «Спробувати ще раз». Якщо не допоможе, напишіть Яні.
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
 * The other states of row 13 (no internet on the first sign-in, a failed restore) have their own screens.
 */
export const ErrorBoundary = ({ error, retry }: ErrorBoundaryProps) => {
  useEffect(() => {
    // The boundary has caught it, so Sentry would not see it by itself.
    reportError('A screen failed to draw', error);
    // The database may fail before the first screen, while the splash still covers everything.
    hideSplash();
  }, [error]);

  return (
    <ThemeProvider>
      <CrashScreen retry={retry} />
    </ThemeProvider>
  );
};

export default Sentry.wrap(RootLayout);
