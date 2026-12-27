import { Redirect, useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { hoursOf } from '@/features/booking/slots';
import { DayPickerScreen } from '@/features/day/DayPickerScreen';
import { useChange } from '@/features/settings/change';
import { dayKeyOf } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

// "Вибрати день" for "Інший час" of a conflict (9.5): days gone and days its room does not work after
// the change cannot be picked.
const ConflictCalendar = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { change, choiceDay, browse } = useChange();
  const appointment = change?.conflicts.find((item) => item.id === id);
  if (!change || !appointment || !choiceDay) {
    return <Redirect href="/settings" />;
  }

  const after = change.apply(data.clinic);
  return (
    <DayPickerScreen
      selected={choiceDay}
      today={dayKeyOf(data.now)}
      isClosed={(day) => !hoursOf(after, appointment.roomId, day)}
      pastDisabled
      onPick={(day) => {
        browse(day);
        router.back();
      }}
    />
  );
};

export default ConflictCalendar;
