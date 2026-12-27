import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { WHEEL_STEP_MIN } from '@/config';
import { useData } from '@/data/store';
import { lookup } from '@/data/lookup';
import type { Appointment } from '@/data/types';
import { withoutBooking } from '@/features/booking/correction';
import { knownPatient, useBookingDraft } from '@/features/booking/draft';
import { proceduresOf, useTakeTime } from '@/features/booking/flow';
import { manualClashes } from '@/features/booking/manualTime';
import { addMinutesToClock, ceilToStep, hoursOf, isClockTime, spanOfVisit } from '@/features/booking/slots';
import { formatMinutes, formatShortDate, momentOf } from '@/format/date';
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
// the free windows; a time over another visit is shown with whose it is, and one outside the room's
// working time says why.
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
      (at !== undefined && isClockTime(at) ? at : undefined) ??
        (service && hoursOf(data, service.roomId, day)?.start) ??
        `${CLOCK_HOURS[0]}:${CLOCK_MINUTES[0]}`,
      WHEEL_STEP_MIN,
    ),
  );
  if (!service) {
    return <Redirect href={{ pathname: '/book/[day]/services', params: { day: draft.day } }} />;
  }
  if (at !== undefined && !isClockTime(at)) {
    return <Redirect href={{ pathname: '/book/[day]/time', params: { day: draft.day, index: String(index) } }} />;
  }

  const end = addMinutesToClock(start, service.durationMin);
  const future = momentOf(day, start).getTime() > new Date(data.now).getTime();
  const procedures = proceduresOf(draft, data.services, data.serviceAddons);
  // The other procedures of this booking that already have a time on the day.
  const picked = procedures.flatMap((other) => {
    const slot = draft.picks[other.id];
    if (other.id === service.id || slot?.day !== day) return [];
    return [{ serviceId: other.id, start: slot.time, end: addMinutesToClock(slot.time, other.durationMin) }];
  });
  // The booking being corrected does not stand in its own way.
  const schedule = { ...data, appointments: withoutBooking(data.appointments, draft.correcting) };
  const clashes = manualClashes(schedule, {
    roomId: service.roomId,
    day,
    time: { start, end },
    patientId: knownPatient(draft, data.patients)?.id ?? null,
    picked,
  });
  const nameOf = (serviceId: string): string => lowerFirst(lookup(data.services, serviceId, 'service').name);
  const whose = (appointment: Appointment): string => {
    const patient = lookup(data.patients, appointment.patientId, 'patient');
    const { start: from, end: to } = spanOfVisit(appointment);
    return `${surnameOf(patient.name)} (${nameOf(appointment.serviceId)}, ${from}–${to})`;
  };
  const others = clashes.room.map(whose);
  // "У цей час у Коваль гастроскопія (11:00–11:30)": the case-free form, as the surname is not declined.
  const own = clashes.patient.map((item) => `${nameOf(item.serviceId)} (${item.start}–${item.end})`);
  const ownSentence = own.length > 0 ? `У цей час у ${surnameOf(draft.name)} ${own.join(' і ')}.` : null;
  // The sentences after the overlaps with the room's visits; without those, the first one is the bold lead.
  const sentences = [...(ownSentence ? [ownSentence] : []), ...clashes.schedule];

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
        {/* Stays mounted, so TalkBack says a warning as the wheels bring it up. */}
        <View accessibilityLiveRegion="polite">
          {!future && (
            <Banner tone="warning">
              <Text variant="caption" weight="bold" color="warningText">
                Цей час уже минув. Виберіть інший.
              </Text>
            </Banner>
          )}
          {future && (others.length > 0 || sentences.length > 0) && (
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
                {sentences.map((sentence, position) => (
                  <Text
                    key={sentence}
                    variant="caption"
                    weight={others.length === 0 && position === 0 ? 'bold' : 'regular'}
                    color="warningText"
                  >
                    {sentence}{' '}
                  </Text>
                ))}
                Записати все одно?
              </Text>
            </Banner>
          )}
        </View>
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
