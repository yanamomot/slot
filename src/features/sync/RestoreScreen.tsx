import { Cloud, TriangleAlert } from '@/ui/icons';
import { View } from 'react-native';

import { countRecordsOf } from '@/format/plural';
import { groupDigits } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { ProgressBar } from '@/ui/ProgressBar';
import { Text } from '@/ui/Text';

import { REPORTED } from './SyncNotice';
import type { RestoreFailure, RestoreState } from './SyncProvider';

type RestoreScreenProps = { restore: RestoreState; onRetry: () => void };

const FAILURE_TEXTS: Readonly<Record<RestoreFailure, string>> = {
  offline: 'Перевірте, чи є інтернет, і натисніть «Спробувати ще раз».',
  cloudDown: 'Хмара зараз не відповідає. Зачекайте кілька хвилин і натисніть «Спробувати ще раз».',
  other: 'Відновити їх зараз не виходить. Натисніть «Спробувати ще раз». Якщо не вийде, напишіть Яні.',
};

/** The records coming back from the cloud to an empty phone (13.4), and the restore that broke off
 * (13.11), with "Спробувати ще раз"; Yana gets the report of a broken one by itself (`SyncProvider`). */
export const RestoreScreen = ({ restore, onRetry }: RestoreScreenProps) => {
  const { colors, space } = useTheme();
  const failed = restore.kind === 'failed';
  const progress = restore.kind === 'running' ? restore.progress : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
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
      {failed && (
        <BottomBar>
          <Button label="Спробувати ще раз" variant="primary" size="large" onPress={onRetry} />
        </BottomBar>
      )}
    </View>
  );
};
