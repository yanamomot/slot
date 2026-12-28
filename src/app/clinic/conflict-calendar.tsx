import { Redirect, useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { hoursOf } from '@/features/booking/slots';
import { DayPickerScreen } from '@/features/day/DayPickerScreen';
import { useChange, useConflictList } from '@/features/settings/change';
import { useLeaveWhenGone } from '@/features/settings/useLeaveWhenGone';
import { dayKeyOf } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

// "Вибрати день" for "Інший час" of a conflict (9.5): days gone and days its room does not work after
// the change cannot be picked.
const ConflictCalendar = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { choiceDay, browse } = useChange();
  const list = useConflictList();
  const appointment = list?.conflicts.find((item) => item.id === id);
  useLeaveWhenGone(list !== null && !appointment);
  if (!list || !choiceDay) {
    return <Redirect href="/settings" />;
  }
  if (!appointment) return null;

  const { after } = list;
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
