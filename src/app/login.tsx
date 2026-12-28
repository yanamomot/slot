import { Calendar, Cloud, Lock, User } from '@/ui/icons';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { useClearPhone } from '@/features/auth/useClearPhone';
import { useSync } from '@/features/sync/SyncProvider';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { ToastScrollView } from '@/features/undo/ToastScroll';

// "Вхід" (1.1): one button, Google's account picker. Without internet the first sign-in cannot be done
// (13.2), and neither while the cloud answers with an error; an account the cloud does not know is turned
// back (13.3). The gate of the root layout opens
// the permissions (1.2) once she is in. After a sign-out the records leave the phone here; while that
// fails, a sheet says so at once and a banner keeps offering it.
const RETRY_CLEAR = 'Прибрати записи з телефона';

const Login = () => {
  const { state, signIn } = useAuth();
  const problem = state.kind === 'signedOut' ? state.problem : null;
  // No internet or a cloud error: the same tap again is the way on.
  const retry = problem === 'offline' || problem === 'cloudDown' || problem === 'failed';
  const [busy, setBusy] = useState(false);
  const { colors, size, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const clearing = useClearPhone();
  const { sendReport } = useSync();

  return (
    <View style={{ flex: 1 }}>
      <ToastScrollView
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
        {clearing.failed && (
          <Banner
            tone="danger"
            action={<Button label={RETRY_CLEAR} variant="danger" size="large" onPress={clearing.retry} />}
          >
            <Text weight="bold" color="dangerText">
              Записи ще є на цьому телефоні
            </Text>
            <Text variant="caption" color="dangerText">
              Після виходу їх не вдалося прибрати. Натисніть «{RETRY_CLEAR}». Якщо не вийде, надішліть звіт Яні.
            </Text>
          </Banner>
        )}
        {problem === 'offline' && (
          <Banner tone="warning" icon={Cloud}>
            <Text weight="bold" color="warningText">
              Потрібен інтернет для першого входу
            </Text>
            <Text variant="caption" color="warningText">
              Увімкніть Wi‑Fi або мобільний інтернет і натисніть кнопку ще раз. Далі застосунок працюватиме й без
              інтернету.
            </Text>
          </Banner>
        )}
        {problem === 'cloudDown' && (
          <Banner tone="warning" icon={Cloud}>
            <Text weight="bold" color="warningText">
              Хмара тимчасово недоступна
            </Text>
            <Text variant="caption" color="warningText">
              Справа не у вашому телефоні. Зачекайте кілька хвилин і натисніть кнопку ще раз, а якщо не допоможе,
              напишіть Яні.
            </Text>
          </Banner>
        )}
        {problem === 'failed' && (
          <Banner tone="warning" icon={Cloud}>
            <Text weight="bold" color="warningText">
              Не вдалося увійти
            </Text>
            <Text variant="caption" color="warningText">
              Натисніть кнопку ще раз, а якщо не допоможе, напишіть Яні.
            </Text>
          </Banner>
        )}
        {problem === 'noAccess' && (
          <Banner tone="danger" icon={Lock}>
            <Text weight="bold" color="dangerText">
              Цей акаунт не має доступу
            </Text>
            <Text variant="caption" color="dangerText">
              Спробуйте інший акаунт або напишіть Яні.
            </Text>
          </Banner>
        )}
      </ToastScrollView>
      <BottomBar gap="md">
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          Відкриється вибір Google-акаунта на цьому телефоні
        </Text>
        <Button
          label={retry ? 'Спробувати ще раз' : problem === 'noAccess' ? 'Увійти іншим акаунтом' : 'Увійти через Google'}
          icon={retry ? undefined : User}
          variant="primaryOutline"
          size="large"
          disabled={busy}
          onPress={() => {
            setBusy(true);
            // signIn never rejects: what it cannot handle goes to the ErrorBoundary.
            void signIn().finally(() => setBusy(false));
          }}
        />
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          Вхід потрібен лише один раз на цьому телефоні
        </Text>
      </BottomBar>
      <BottomSheet
        visible={clearing.sheetOpen}
        onClose={clearing.closeSheet}
        title="Не вдалося прибрати записи з телефона"
        subtitle="Записи ще є на цьому телефоні. Спробуйте ще раз. Якщо не вийде, надішліть звіт Яні."
      >
        <Button label="Спробувати ще раз" variant="primary" size="large" onPress={clearing.retry} />
        <Button label="Надіслати звіт Яні" variant="outline" size="large" onPress={sendReport} />
        <Button label="Зрозуміло" variant="outline" size="large" onPress={clearing.closeSheet} />
      </BottomSheet>
    </View>
  );
};

export default Login;
