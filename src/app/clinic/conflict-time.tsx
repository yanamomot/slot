import { Redirect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { NoFreeTimeCard } from '@/features/booking/NoFreeTimeCard';
import { hoursOf } from '@/data/slots';
import { WeekStrip } from '@/features/day/WeekStrip';
import { useDismissWhen } from '@/features/navigation/useDismissWhen';
import { announceNewTime } from '@/features/settings/TimeChange';
import { useChange, useConflictList } from '@/features/settings/change';
import { choiceNoFreeReason, choiceTimes } from '@/features/settings/conflicts';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { dayKeyOf } from '@/format/date';
import { shortNameOf } from '@/format/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { ScreenHeader } from '@/ui/ScreenHeader';

// "Інший час" for one visit on "Перенести записи" (9.5): the free times of its room after the change;
// a tap takes the time and goes back to the list.
const ConflictTime = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { resolve, choiceDay: day, browse } = useChange();
  const list = useConflictList();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  const appointment = list?.conflicts.find((item) => item.id === id);
  const today = dayKeyOf(data.now);
  // Back to "Перенести записи" when the visit is no longer on the list: sync removed it, or it fits again.
  useDismissWhen(list !== null && !appointment, '/clinic/conflicts');
  if (!list || !day) {
    return <Redirect href="/settings" />;
  }
  if (!appointment) return null;

  // A time of the list that went by or was taken meanwhile holds nothing here either.
  const { after, resolutions: settled } = list;
  const patient = lookup(data.patients, appointment.patientId, 'patient');
  const room = lookup(after.rooms, appointment.roomId, 'room');
  const action = settled.find(({ appointmentId }) => appointmentId === id)?.action;
  const times = choiceTimes(after, settled, appointment, day, data.now);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Інший час" subtitle={shortNameOf(patient.name)} onBack={() => router.back()} />
      <ToastScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: bottomSpace,
          gap: space.md,
        }}
      >
        <WeekStrip
          day={day}
          today={today}
          isClosed={(item) => !hoursOf(after, appointment.roomId, item)}
          pastDisabled
          onSelect={browse}
          onOpenCalendar={() => router.push({ pathname: '/clinic/conflict-calendar', params: { id } })}
        />
        {times.length === 0 ? (
          <NoFreeTimeCard
            day={day}
            roomName={room.name}
            reason={choiceNoFreeReason(after, settled, appointment, day, data.now)}
          />
        ) : (
          <FreeTimes
            day={day}
            times={times}
            selected={action?.kind === 'move' && action.slot.day === day ? action.slot.time : null}
            onPick={(time) => {
              const move = { kind: 'move', slot: { day, time } } as const;
              resolve({ appointmentId: appointment.id, action: move });
              announceNewTime(appointment.startsAt, move);
              router.back();
            }}
          />
        )}
      </ToastScrollView>
    </View>
  );
};

export default ConflictTime;
