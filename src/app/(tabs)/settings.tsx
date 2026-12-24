import { Link } from 'expo-router';
import { Lock, Stethoscope, UserRound } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { useSignedInEmail } from '@/features/auth/AuthProvider';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Card } from '@/ui/Card';
import { NavRow } from '@/ui/NavRow';
import { Text } from '@/ui/Text';

// Settings (9.1): closing time, the rooms with their procedures (their own screen, clinic/services) and
// the account.
// In development builds it also links to the UI kit.
const SettingsScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const email = useSignedInEmail();
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();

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
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.sm }}>
        <Card>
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
            <Pressable
              android_ripple={{ color: colors.primarySoft }}
              style={{ minHeight: size.control, justifyContent: 'center' }}
            >
              <Text weight="semibold" color="primaryText">
                UI kit (dev only)
              </Text>
            </Pressable>
          </Link>
        )}
      </ScrollView>
    </View>
  );
};

export default SettingsScreen;
