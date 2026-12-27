import { Clock } from 'lucide-react-native';
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { isPhoneClockWrong, onPhoneClockChange } from '@/data/cloud/serverClock';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { Text } from '@/ui/Text';

/** The warning on the day when the phone's date or time is clearly wrong; nothing otherwise. */
export const ClockNotice = () => {
  const { space } = useTheme();
  const wrong = useSyncExternalStore(onPhoneClockChange, isPhoneClockWrong);
  if (!wrong) return null;
  return (
    <View style={{ paddingTop: space.lg, paddingHorizontal: space.lg }}>
      <Banner tone="warning" icon={Clock}>
        <Text weight="bold" color="warningText">
          Перевірте годинник телефона
        </Text>
        <Text variant="caption" color="warningText">
          Дата або час неправильні, тому записи можуть показуватися не в той день. У налаштуваннях телефона увімкніть
          автоматичні дату й час.
        </Text>
      </Banner>
    </View>
  );
};
