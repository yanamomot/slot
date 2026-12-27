import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { WHEEL_STEP_MIN } from '@/config';
import { useData } from '@/data/store';
import type { Appointment } from '@/data/types';
import { useBookingDraft } from '@/features/booking/draft';
import { proceduresOf, useTakeTime } from '@/features/booking/flow';
import { addMinutesToClock, ceilToStep, hoursOf, overlapsWith } from '@/features/booking/slots';
import { formatMinutes, formatShortDate, formatTime, momentOf } from '@/format/date';
import { joinWithDots, lowerFirst, surnameOf } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { CLOCK_HOURS, CLOCK_MINUTES, ClockWheels } from '@/ui/ClockWheels';

// "Інший час вручну" (4.2): any future time, for when the doctor agreed to take the patient outside
// the free windows; a time over another visit is shown with whose it is.
const ManualTime = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft } = useBookingDraft();
  const takeTime = useTakeTime();
  const { space } = useTheme();
  // at: the time chosen on the step-3 screen for this day, if any.
  const { index: indexParam, at } = useLocalSearchParams<{ index?: string; at?: string }>();
  const index = Number(indexParam ?? '0');
  const service = proceduresOf(draft, data.services, data.serviceAddons)[index];
  const day = draft.browseDay;
  // A free time can sit off the wheel's step (an add-on of 7 minutes ends a visit at 09:37): the wheels
  // start on the next mark, which is still free of the visit before.
  const [start, setStart] = useState(() =>
    ceilToStep(
      at ?? (service && hoursOf(data, service.roomId, day)?.start) ?? `${CLOCK_HOURS[0]}:${CLOCK_MINUTES[0]}`,
      WHEEL_STEP_MIN,
    ),
  );
  if (!service) {
    return <Redirect href={{ pathname: '/book/[day]/services', params: { day: draft.day } }} />;
  }

  const end = addMinutesToClock(start, service.durationMin);
  const future = momentOf(day, start).getTime() > new Date(data.now).getTime();
  const overlaps = overlapsWith(data, service.roomId, day, { start, end });
  const whose = (appointment: Appointment): string => {
    const patient = data.patients.find(({ id }) => id === appointment.patientId);
    const other = data.services.find(({ id }) => id === appointment.serviceId);
    if (!patient || !other) {
      throw new Error(`Visit ${appointment.id} has no patient or service`);
    }
    const from = formatTime(appointment.startsAt);
    return `${surnameOf(patient.name)} (${lowerFirst(other.name)}, ${from}–${addMinutesToClock(from, appointment.durationMin)})`;
  };
  // The patient's own other procedures that day: a person cannot be in two rooms at once.
  const own = proceduresOf(draft, data.services, data.serviceAddons).flatMap((other) => {
    const slot = draft.picks[other.id];
    if (other.id === service.id || slot?.day !== day) return [];
    const otherEnd = addMinutesToClock(slot.time, other.durationMin);
    return slot.time < end && start < otherEnd ? [`${lowerFirst(other.name)} (${slot.time}–${otherEnd})`] : [];
  });
  const others = overlaps.map(whose);
  // "У цей час у Коваль гастроскопія (11:00–11:30)": the case-free form, as the surname is not declined.
  const ownSentence = own.length > 0 ? `У цей час у ${surnameOf(draft.name)} ${own.join(' і ')}.` : null;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Інший час"
        subtitle={joinWithDots(
          `${service.name}, ${formatMinutes(service.durationMin)}`,
          lowerFirst(formatShortDate(day)),
        )}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <Text variant="caption" color="textMuted">
          Для випадків, коли лікар погодився взяти пацієнта поза вільними вікнами.
        </Text>
        <ClockWheels value={start} onChange={setStart} />
        {!future && (
          <Banner tone="warning">
            <Text variant="caption" weight="bold" color="warningText">
              Цей час уже минув. Виберіть інший.
            </Text>
          </Banner>
        )}
        {future && (others.length > 0 || ownSentence) && (
          <Banner tone="warning">
            <Text variant="caption" color="warningText">
              {others.length > 0 && (
                <>
                  <Text variant="caption" weight="bold" color="warningText">
                    {start}–{end} накладається
                  </Text>{' '}
                  {others.length === 1 ? 'на запис' : 'на записи'} {others.join(', ')}.{' '}
                </>
              )}
              {ownSentence && (
                <Text variant="caption" weight={others.length > 0 ? 'regular' : 'bold'} color="warningText">
                  {ownSentence}
                </Text>
              )}{' '}
              Записати все одно?
            </Text>
          </Banner>
        )}
      </ScrollView>
      <BottomBar gap="md">
        <Button
          label={`Записати на ${start}`}
          icon={Check}
          size="large"
          disabled={!future}
          onPress={() => takeTime(index, { day, time: start }, 'replace')}
        />
        <Button label="Вибрати інший час" variant="outline" onPress={() => router.back()} />
      </BottomBar>
    </View>
  );
};

export default ManualTime;
