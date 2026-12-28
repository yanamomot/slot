import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { useClock } from '@/data/clock';
import { serverClock, serverTimeAtLeast, skewNow, subscribeServerClock } from '@/data/cloud/serverClock';
import { useData } from '@/data/store';
import { reportError } from '@/features/crashes/reportProblem';
import { useSync } from '@/features/sync/SyncProvider';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import { isClockWrong, needsStamp } from './clockCheck';
import { openDateSettings } from './openDateSettings';

/** The warning at the top of the day while the phone's clock is obviously wrong; nothing otherwise. */
export const ClockNotice = () => {
  const { phoneNow } = useClock();
  const { newestServerStamp } = useData();
  const { status } = useSync();
  const { space } = useTheme();
  const measured = useSyncExternalStore(subscribeServerClock, serverClock);
  const [stamp, setStamp] = useState<number | null>(null);

  // The server's stamps reach the phone only with a sync (or go with the records at a sign-out).
  const readStamp = useEffectEvent(() => {
    newestServerStamp().then(setStamp, (error: unknown) => {
      reportError('Could not read the newest time of the cloud', error);
    });
  });
  // Judged again at each new minute and each return to the app (`useClock`): a clock set in the phone's
  // settings meanwhile drops the old measurement, so the warning goes without waiting for the cloud.
  const skew = skewNow(measured);
  const stampNeeded = needsStamp(skew);
  useEffect(() => {
    if (stampNeeded) readStamp();
  }, [status.lastSyncedAt, stampNeeded]);

  const last = measured && { skew: measured.skew, serverAtLeast: serverTimeAtLeast(measured) };
  if (!isClockWrong({ phoneNow: Date.parse(phoneNow), skew, stamp, last })) return null;

  return (
    <View style={{ paddingTop: space.lg, paddingHorizontal: space.lg }}>
      <Banner
        tone="warning"
        action={
          <Button
            label="Відкрити налаштування часу"
            variant="outline"
            size="large"
            onPress={() => void openDateSettings()}
          />
        }
      >
        <Text weight="bold" color="warningText">
          Годинник на телефоні неправильний
        </Text>
        <Text variant="caption" color="warningText">
          Через це «сьогодні» й вільний час можуть бути не ті. Увімкніть у налаштуваннях телефона автоматичні дату й
          час.
        </Text>
      </Banner>
    </View>
  );
};
