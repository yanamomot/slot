import { Cloud, TriangleAlert } from '@/ui/icons';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { countRecordsOf } from '@/format/plural';
import { groupDigits } from '@/format/text';
import { useAuth } from '@/features/auth/AuthProvider';
import { signOutOwingWipe } from '@/features/auth/clearPhone';
import { reportError } from '@/features/crashes/reportProblem';
import { UpdateNotice } from '@/features/updates/UpdateNotice';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { ProgressBar } from '@/ui/ProgressBar';
import { Text } from '@/ui/Text';

import { REPORTED } from './SyncNotice';
import { useSync, type RestoreFailure, type RestoreState } from './SyncProvider';

type RestoreScreenProps = { restore: RestoreState; onRetry: () => void };

const FAILURE_TEXTS: Readonly<Record<RestoreFailure, string>> = {
  offline: 'Перевірте, чи є інтернет, і натисніть «Спробувати ще раз».',
  cloudDown: 'Хмара зараз не відповідає. Зачекайте кілька хвилин і натисніть «Спробувати ще раз».',
  other: 'Відновити їх зараз не виходить. Натисніть «Спробувати ще раз». Якщо не вийде, напишіть Яні.',
};

/** The records coming back from the cloud to an empty phone (13.4), and the restore that broke off
 * (13.11), with "Спробувати ще раз"; Yana gets the report of a broken one by itself (`SyncProvider`).
 * When trying again cannot help, the broken one also offers a new version of the app and a sign-out, to
 * sign in with another account: the phone holds nothing to lose. */
export const RestoreScreen = ({ restore, onRetry }: RestoreScreenProps) => {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const { report } = useSync();
  const [signOutFailed, setSignOutFailed] = useState(false);
  const leave = () => {
    setSignOutFailed(false);
    signOutOwingWipe(signOut).catch((error: unknown) => {
      reportError('Could not sign out', error);
      report('sign-out-failed');
      setSignOutFailed(true);
    });
  };
  const failed = restore.kind === 'failed';
  const progress = restore.kind === 'running' ? restore.progress : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Scrolls when a large font leaves no room for all of it. */}
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top }}>
        {failed && <UpdateNotice />}
        <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
          {failed ? (
            <IconCircle icon={TriangleAlert} size="large" color="warningText" background="warningSoft" />
          ) : (
            <IconCircle icon={Cloud} size="large" />
          )}
          <Text
            variant="title"
            weight="bold"
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={{ textAlign: 'center' }}
          >
            {failed ? 'Не вдалося відновити записи' : 'Відновлюємо записи з хмари…'}
          </Text>
          {restore.kind === 'failed' ? (
            <>
              <Text color="textMuted" style={{ textAlign: 'center' }}>
                Записи в хмарі в безпеці. {FAILURE_TEXTS[restore.cause]} Поки записи не відновлено, записувати нових
                пацієнтів не можна.
              </Text>
              <Text color="textMuted" style={{ textAlign: 'center' }}>
                {REPORTED}
              </Text>
            </>
          ) : (
            <>
              <View style={{ alignSelf: 'stretch' }}>
                <ProgressBar
                  done={progress?.loaded ?? 0}
                  total={progress?.total ?? 0}
                  accessibilityLabel="Відновлено записів"
                />
              </View>
              {progress && (
                <Text color="textMuted" style={{ textAlign: 'center' }}>
                  Завантажено {groupDigits(progress.loaded)} з {countRecordsOf(progress.total)}
                </Text>
              )}
              <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
                Це потрібно лише один раз після встановлення. Не закривайте застосунок і не вимикайте інтернет.
              </Text>
            </>
          )}
        </View>
      </ScrollView>
      {failed && (
        <BottomBar gap="md">
          {signOutFailed && (
            <Text color="dangerText" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
              Не вдалося вийти з акаунта. Спробуйте ще раз. Якщо не вийде, напишіть Яні.
            </Text>
          )}
          <Button label="Спробувати ще раз" variant="primary" size="large" onPress={onRetry} />
          {/* Without internet the sign-in after it cannot work, and she would be left on the sign-in screen. */}
          {restore.cause !== 'offline' && (
            <Button label="Вийти з акаунта" variant="outline" size="large" onPress={leave} />
          )}
        </BottomBar>
      )}
    </View>
  );
};
