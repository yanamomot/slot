import { useData } from '@/data/store';
import { hoursOf } from '@/features/booking/slots';
import { DayPickerScreen } from '@/features/day/DayPickerScreen';
import { useMoveDraft } from '@/features/move/draft';
import { dayKeyOf } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

// "Вибрати день" while moving (5.4): days gone and days the room of the procedure does not work
// cannot be picked.
const MoveCalendar = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft, browse } = useMoveDraft();
  const service = data.services.find(({ id }) => id === draft.serviceId);
  if (!service) {
    throw new Error(`No service ${draft.serviceId}`);
  }

  return (
    <DayPickerScreen
      selected={draft.browseDay}
      today={dayKeyOf(data.now)}
      isClosed={(day) => !hoursOf(data, service.roomId, day)}
      pastDisabled
      onPick={(day) => {
        browse(day);
        router.back();
      }}
    />
  );
};

export default MoveCalendar;
