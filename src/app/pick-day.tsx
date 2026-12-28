import { useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { DayPickerScreen } from '@/features/day/DayPickerScreen';
import { isDayOffWithoutVisits } from '@/features/day/dayView';
import { dayKeyOf, isDayKey, type DayKey } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

// "Вибрати день" (7.4): a month calendar; a tap opens the day.
const PickDayScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = dayKeyOf(data.now);
  const selected = params.date !== undefined && isDayKey(params.date) ? params.date : today;

  return (
    <DayPickerScreen
      selected={selected}
      today={today}
      isClosed={(day) => isDayOffWithoutVisits(data, day)}
      pastDisabled={false}
      onPick={(day: DayKey) => router.dismissTo({ pathname: '/', params: { date: day } })}
    />
  );
};

export default PickDayScreen;
