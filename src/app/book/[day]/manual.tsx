import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WHEEL_STEP_MIN } from '@/config';
import { useData } from '@/data/store';
import type { Appointment } from '@/data/types';
import { useBookingDraft } from '@/features/booking/draft';
import { proceduresOf, useTakeTime } from '@/features/booking/flow';
import { addMinutesToClock, hoursOf, overlapsWith } from '@/features/booking/slots';
import { formatMinutes, formatShortDate, formatTime, MINUTES_PER_HOUR, momentOf } from '@/format/date';
import { joinWithDots, lowerFirst, surnameOf } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { WHEEL_ROWS_AROUND, Wheel } from '@/ui/Wheel';

const HOURS_PER_DAY = 24;
const twoDigits = (value: number): string => String(value).padStart(2, '0');
const HOURS = Array.from({ length: HOURS_PER_DAY }, (_, hour) => twoDigits(hour));
const MINUTES = Array.from({ length: MINUTES_PER_HOUR / WHEEL_STEP_MIN }, (_, step) =>
  twoDigits(step * WHEEL_STEP_MIN),
);

// "Інший час вручну" (4.2): any future time, for when the doctor agreed to take the patient outside
// the free windows; a time over another visit is shown with whose it is.
const ManualTime = () => {
  const data = useData();
  const { draft } = useBookingDraft();
  const takeTime = useTakeTime();
  const { colors, size, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  // at: the time chosen on the step-3 screen for this day, if any.
  const { index: indexParam, at } = useLocalSearchParams<{ index?: string; at?: string }>();
  const index = Number(indexParam ?? '0');
  const service = proceduresOf(draft, data.services)[index];
  const day = draft.browseDay;
  const [start, setStart] = useState(
    at ?? (service && hoursOf(data, service.roomId, day)?.start) ?? `${HOURS[0]}:${MINUTES[0]}`,
  );
  if (!service) {
    return <Redirect href={{ pathname: '/book/[day]/services', params: { day: draft.day } }} />;
  }

  const [hour, minute] = start.split(':');
  if (hour === undefined || minute === undefined) {
    throw new Error(`Bad time ${start}`);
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
  const own = proceduresOf(draft, data.services).flatMap((other) => {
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
        <Card style={{ paddingVertical: space.sm, paddingHorizontal: space.xl }}>
          {/* The band behind the picked row of both wheels. */}
          <View
            style={{
              position: 'absolute',
              left: space.sm,
              right: space.sm,
              top: space.sm + size.controlCompact * WHEEL_ROWS_AROUND,
              height: size.controlCompact,
              borderRadius: radius.sm,
              backgroundColor: colors.surfaceMuted,
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Wheel
              values={HOURS}
              value={hour}
              onChange={(value) => setStart(`${value}:${minute}`)}
              accessibilityLabel="Година"
            />
            <Text variant="time">:</Text>
            <Wheel
              values={MINUTES}
              value={minute}
              onChange={(value) => setStart(`${hour}:${value}`)}
              accessibilityLabel="Хвилини"
            />
          </View>
        </Card>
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
      <View
        style={{
          gap: space.md,
          paddingHorizontal: space.lg,
          paddingTop: space.sm,
          paddingBottom: insets.bottom + space.xl,
        }}
      >
        <Button
          label={`Записати на ${start}`}
          icon={Check}
          size="large"
          disabled={!future}
          onPress={() => takeTime(index, { day, time: start }, 'replace')}
        />
        <Button label="Вибрати інший час" variant="outline" onPress={() => router.back()} />
      </View>
    </View>
  );
};

export default ManualTime;
