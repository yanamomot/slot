import { Redirect, useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { useBookingDraft } from '@/features/booking/draft';
import { hoursOf } from '@/features/booking/slots';
import { DayPickerScreen } from '@/features/day/DayPickerScreen';
import { dayKeyOf } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

// "Вибрати день" while booking (4.1): days gone and days the room does not work cannot be picked.
const BookingCalendar = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft, browse } = useBookingDraft();
  const { room } = useLocalSearchParams<{ room?: string }>();
  if (room === undefined || !data.rooms.some(({ id }) => id === room)) {
    return <Redirect href={{ pathname: '/book/[day]/services', params: { day: draft.day } }} />;
  }

  return (
    <DayPickerScreen
      selected={draft.browseDay}
      today={dayKeyOf(data.now)}
      isClosed={(day) => !hoursOf(data, room, day)}
      pastDisabled
      onPick={(day) => {
        browse(day);
        router.back();
      }}
    />
  );
};

export default BookingCalendar;
