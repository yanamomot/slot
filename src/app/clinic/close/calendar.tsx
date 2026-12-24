import { useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { hoursOf } from '@/features/booking/slots';
import { DayPickerScreen } from '@/features/day/DayPickerScreen';
import { isClosedDay } from '@/features/day/dayView';
import { useCloseDraft, type CloseEdge } from '@/features/settings/closeDraft';
import { dayKeyOf } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

// The calendar of "Закрити день або час" (11.2): the day of a part-of-day closure, or the first or the
// last of the days. A range may take in days off; a part of a day is closed only on a working day.
const CloseCalendar = () => {
  const router = useGuardedRouter();
  const { edge = 'day' } = useLocalSearchParams<{ edge?: CloseEdge }>();
  const data = useData();
  const { draft, update } = useCloseDraft();
  const today = dayKeyOf(data.now);
  const selected = edge === 'from' ? draft.from : edge === 'to' ? draft.to : draft.day;

  return (
    <DayPickerScreen
      selected={selected}
      today={today}
      isClosed={(day) =>
        edge === 'day' &&
        (draft.room === null || draft.room === 'all' ? isClosedDay(data, day) : !hoursOf(data, draft.room, day))
      }
      pastDisabled
      onPick={(day) => {
        if (edge === 'from') update({ from: day, to: day > draft.to ? day : draft.to });
        else if (edge === 'to') update({ to: day, from: day < draft.from ? day : draft.from });
        else update({ day });
        router.back();
      }}
    />
  );
};

export default CloseCalendar;
