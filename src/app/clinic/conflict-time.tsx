import { Redirect, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { NoFreeTimeCard } from '@/features/booking/NoFreeTimeCard';
import { hoursOf } from '@/features/booking/slots';
import { WeekStrip } from '@/features/day/WeekStrip';
import { announceNewTime } from '@/features/settings/TimeChange';
import { useChange } from '@/features/settings/change';
import { choiceNoFreeReason, choiceTimes, recheckedResolutions } from '@/features/settings/conflicts';
import { dayKeyOf } from '@/format/date';
import { shortNameOf } from '@/format/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { ScreenHeader } from '@/ui/ScreenHeader';

// "Інший час" for one visit on "Перенести записи" (9.5): the free times of its room after the change;
// a tap takes the time and goes back to the list.
const ConflictTime = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { change, resolutions, resolve, choiceDay: day, browse } = useChange();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const bottomSpace = useBottomSpace();
  const appointment = change?.conflicts.find((item) => item.id === id);
  const today = dayKeyOf(data.now);
  if (!change || !appointment || !day) {
    return <Redirect href="/settings" />;
  }

  const after = change.apply(data.clinic);
  const patient = lookup(data.patients, appointment.patientId, 'patient');
  const room = lookup(after.rooms, appointment.roomId, 'room');
  // A time of the list that went by or was taken meanwhile holds nothing here either.
  const settled = recheckedResolutions(after, resolutions, data.now);
  const action = settled.find(({ appointmentId }) => appointmentId === id)?.action;
  const times = choiceTimes(after, settled, appointment, day, data.now);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Інший час" subtitle={shortNameOf(patient.name)} onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: bottomSpace + toastSpace,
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
            reason={choiceNoFreeReason(after, resolutions, appointment, day, data.now)}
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
      </ScrollView>
    </View>
  );
};

export default ConflictTime;
