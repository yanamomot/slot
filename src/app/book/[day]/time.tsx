import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKING_STEPS } from '@/config';
import { useData } from '@/data/store';
import type { Service } from '@/data/types';
import { knownPatient, useBookingDraft } from '@/features/booking/draft';
import { proceduresOf, useTakeTime } from '@/features/booking/flow';
import { hoursOf, type Slot } from '@/features/booking/slots';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { SuggestionCard } from '@/features/booking/SuggestionCard';
import {
  repeatsOf,
  repeatWarning,
  timeStepView,
  type PickedProcedure,
  type Suggestion,
} from '@/features/booking/timeStep';
import { WeekStrip } from '@/features/day/WeekStrip';
import { dayKeyOf, formatAt, formatDayAccusative, formatShortDate } from '@/format/date';
import { joinWithDots, lowerFirst } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

const sameSlot = (a: Slot | null, b: Slot | null): boolean =>
  a !== null && b !== null && a.day === b.day && a.time === b.time;

// "після першої процедури": the number, not the name, so the service name needs no case.
const ORDINALS_GENITIVE = ['першої', 'другої', 'третьої', 'четвертої', 'п’ятої', 'шостої', 'сьомої', 'восьмої'];

const suggestionText = (suggestion: Suggestion, today: string, index: number): { label: string; value: string } => {
  if (suggestion.kind === 'after') {
    const ordinal = ORDINALS_GENITIVE[index - 1];
    if (!ordinal) {
      throw new Error(`No ordinal for procedure ${index}`);
    }
    return { label: `Найближче після ${ordinal} процедури`, value: suggestion.slot.time };
  }
  const { day, time } = suggestion.slot;
  return { label: 'Найближче вільне', value: `${day === today ? 'Сьогодні' : formatShortDate(day)} ${formatAt(time)}` };
};

const finishLabel = (count: number): string =>
  count === 1 ? 'Записати' : count === 2 ? 'Записати обидві' : 'Записати всі';

// Step 3 of a new booking, "Коли …?": a time for each picked procedure in turn (2.4, 2.5, 4.3).
const TimeStep = () => {
  const data = useData();
  const { draft, pick, browse } = useBookingDraft();
  const takeTime = useTakeTime();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const { index: indexParam } = useLocalSearchParams<{ index?: string }>();

  const procedures = proceduresOf(draft, data.services);
  const index = Number(indexParam ?? '0');
  const service = procedures[index];
  if (!service) {
    return <Redirect href={{ pathname: '/book/[day]/services', params: { day: draft.day } }} />;
  }

  const today = dayKeyOf(data.now);
  const day = draft.browseDay;
  const pickedOf = (item: Service): PickedProcedure[] => {
    const slot = draft.picks[item.id];
    return slot ? [{ service: item, slot }] : [];
  };
  const others = procedures.filter((item) => item.id !== service.id).flatMap(pickedOf);
  const previousService = procedures[index - 1];
  const previous = previousService ? pickedOf(previousService)[0] : undefined;
  const view = timeStepView(data, service, day, data.now, others, previous);
  const suggestion = view.kind === 'times' ? view.suggestion : null;
  // Only a time on the day shown counts: her own pick, else the suggested one. A time on a day she is
  // not looking at is never booked from this screen.
  const picked = draft.picks[service.id];
  const chosen = picked?.day === day ? picked : suggestion?.slot.day === day ? suggestion.slot : null;
  const times =
    view.kind === 'times' && chosen?.day === day && !view.free.includes(chosen.time)
      ? [...view.free, chosen.time].sort()
      : view.kind === 'times'
        ? view.free
        : [];

  const room = data.rooms.find(({ id }) => id === service.roomId);
  if (!room) {
    throw new Error(`Service ${service.id} has no room ${service.roomId}`);
  }
  const patient = knownPatient(draft, data.patients);
  const repeats = patient ? repeatsOf(data.appointments, patient.id, service.id, day) : [];
  const warning = patient && repeats.length > 0 ? repeatWarning(patient.name, service, day, today, repeats) : null;
  const next = procedures[index + 1];

  const choose = (slot: Slot) => {
    pick(service.id, slot);
    if (slot.day !== day) browse(slot.day);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title={`Коли ${lowerFirst(service.name)}?`}
        subtitle={
          procedures.length > 1
            ? joinWithDots(`Крок 3 з ${BOOKING_STEPS}`, `процедура ${index + 1} з ${procedures.length}`)
            : `Крок 3 з ${BOOKING_STEPS}`
        }
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
        <StepProgress step={3} total={BOOKING_STEPS} />
        {warning && (
          <Banner tone="warning">
            <Text color="warningText">
              <Text weight="bold" color="warningText">
                {warning.lead}
              </Text>
              {warning.rest}
            </Text>
          </Banner>
        )}
        <WeekStrip
          day={day}
          today={today}
          isClosed={(item) => !hoursOf(data, service.roomId, item)}
          pastDisabled
          onSelect={browse}
          onOpenCalendar={() =>
            router.push({ pathname: '/book/[day]/calendar', params: { day: draft.day, room: service.roomId } })
          }
        />

        {view.kind === 'no_hours' ? (
          <Card style={{ padding: space.lg, gap: space.md }}>
            <Text weight="bold">У цього кабінету ще не задано годин роботи</Text>
            <Button label="Відкрити налаштування" variant="secondary" onPress={() => router.navigate('/settings')} />
          </Card>
        ) : (
          <>
            {view.free.length === 0 && (
              <Card style={{ padding: space.lg, gap: space.sm, alignItems: 'center' }}>
                <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
                  У {formatDayAccusative(day)}, вільного часу немає
                </Text>
                <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
                  {hoursOf(data, service.roomId, day)
                    ? `${room.name}: цього дня все зайнято`
                    : 'Цього дня кабінет не працює'}
                </Text>
              </Card>
            )}
            {suggestion && (
              <SuggestionCard
                {...suggestionText(suggestion, today, index)}
                selected={sameSlot(chosen, suggestion.slot)}
                onPress={() => choose(suggestion.slot)}
              />
            )}
            {times.length > 0 && (
              <FreeTimes
                day={day}
                times={times}
                selected={chosen?.day === day ? chosen.time : null}
                onPick={(time) => choose({ day, time })}
              />
            )}
            <Button
              label="Інший час вручну…"
              variant="soft"
              style={{ alignSelf: 'flex-start' }}
              onPress={() =>
                router.push({
                  pathname: '/book/[day]/manual',
                  params: {
                    day: draft.day,
                    index: String(index),
                    ...(chosen?.day === day ? { at: chosen.time } : {}),
                  },
                })
              }
            />
          </>
        )}
      </ScrollView>
      {/* A full or closed day has nothing to save (4.3): the way on is the suggestion or "Інший час". */}
      {view.kind === 'times' && (view.free.length > 0 || chosen) && (
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: insets.bottom + space.xl }}>
          <Button
            label={next ? `Далі — ${next.name}` : finishLabel(procedures.length)}
            icon={next ? undefined : Check}
            size="large"
            disabled={!chosen}
            onPress={() => chosen && takeTime(index, chosen, 'push')}
          />
        </View>
      )}
    </View>
  );
};

export default TimeStep;
