import { Calendar, User } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

// "Вхід" (1.1): one button. Google sign-in arrives with the cloud at stage 4; until then the
// button goes straight on to the permissions (1.2).
const Login = () => {
  const router = useGuardedRouter();
  const { colors, size, radius, space } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.xxl,
          paddingHorizontal: space.xl,
          paddingBottom: space.lg,
          gap: space.lg,
        }}
      >
        <View
          style={{
            width: size.appMark,
            height: size.appMark,
            borderRadius: radius.lg,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Calendar size={size.appMarkIcon} color={colors.onPrimary} />
        </View>
        <Text variant="time" accessibilityRole="header">
          Запис пацієнтів
        </Text>
        <Text color="textMuted">
          Увійдіть через свій Google-акаунт, щоб записи зберігалися в хмарі й не загубилися, навіть якщо з телефоном
          щось трапиться.
        </Text>
      </ScrollView>
      <BottomBar gap="md">
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          Відкриється вибір Google-акаунта на цьому телефоні
        </Text>
        <Button
          label="Увійти через Google"
          icon={User}
          variant="primaryOutline"
          size="large"
          onPress={() => router.replace('/onboarding')}
        />
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          Вхід потрібен лише один раз на цьому телефоні
        </Text>
      </BottomBar>
    </View>
  );
};

export default Login;
