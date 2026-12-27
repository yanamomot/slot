import { Link } from 'expo-router';
import { Lock, Stethoscope, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { useSignedInEmail } from '@/features/auth/AuthProvider';
import { useCalls } from '@/features/calls/CallsProvider';
import { reportError } from '@/features/crashes/reportProblem';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NavRow } from '@/ui/NavRow';
import { Text } from '@/ui/Text';
import { Tappable } from '@/ui/Tappable';

// Settings (9.1): closing time, the rooms with their procedures (their own screen, clinic/services) and
// the account.
// In development builds it also links to the UI kit.
const SettingsScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const email = useSignedInEmail();
  const { callerIdOn, allowCallerId } = useCalls();
  const { colors, size, space } = useTheme();
  const toastSpace = useToastSpace();
  const insets = useSafeAreaInsets();
  const [askFailed, setAskFailed] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <View
        style={{
          backgroundColor: colors.surface,
          paddingTop: insets.top + space.lg,
          paddingHorizontal: space.lg,
          paddingBottom: space.md,
          borderBottomWidth: space.hairline,
          borderBottomColor: colors.border,
        }}
      >
        <Text variant="time" accessibilityRole="header">
          Налаштування
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: space.lg + toastSpace,
          gap: space.sm,
        }}
      >
        {callerIdOn === false && (
          // 13.10: without caller ID the number of the call on the line is not filled in by itself.
          <Banner
            tone="warning"
            icon={null}
            action={
              <Button
                label="Увімкнути визначення номера"
                size="large"
                onPress={() => {
                  setAskFailed(false);
                  allowCallerId().catch((error: unknown) => {
                    reportError('Could not ask for caller ID', error);
                    setAskFailed(true);
                  });
                }}
              />
            }
          >
            <Text weight="bold" color="warningText">
              Визначення номера вимкнено
            </Text>
            <Text variant="caption" color="warningText">
              Увімкніть, щоб номер того, хто дзвонить, підставлявся сам.
            </Text>
            {askFailed && (
              <Text variant="caption" weight="semibold" color="dangerText">
                Не вдалося запитати дозвіл. Спробуйте ще раз.
              </Text>
            )}
          </Banner>
        )}
        {/* Clips a row's press shade to the card's rounded corners. */}
        <Card style={{ overflow: 'hidden' }}>
          <NavRow
            icon={Lock}
            title="Закрити день або час"
            detail="Вихідний, відпустка, свято"
            onPress={() => router.push('/clinic/close')}
          />
          <View style={{ height: space.hairline, backgroundColor: colors.border, marginHorizontal: space.lg }} />
          <NavRow
            icon={Stethoscope}
            title="Послуги й кабінети"
            detail={data.rooms
              .filter(({ hidden }) => !hidden)
              .map(({ name }) => name)
              .join(', ')}
            onPress={() => router.push('/clinic/services')}
          />
          <View style={{ height: space.hairline, backgroundColor: colors.border, marginHorizontal: space.lg }} />
          <NavRow icon={UserRound} title="Акаунт" detail={email ?? ''} onPress={() => router.push('/account')} />
        </Card>

        {__DEV__ && (
          <Link href="/dev/ui-kit" asChild>
            <Tappable style={{ minHeight: size.control, justifyContent: 'center' }}>
              <Text weight="semibold" color="primaryText">
                UI kit (dev only)
              </Text>
            </Tappable>
          </Link>
        )}
      </ScrollView>
    </View>
  );
};

export default SettingsScreen;
