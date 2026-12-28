import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { BOOKING_STEPS } from '@/config';
import { useData } from '@/data/store';
import type { Service } from '@/data/types';
import { withoutBooking } from '@/features/booking/correction';
import { useBookingDraft } from '@/features/booking/draft';
import { knownPatient } from '@/features/booking/person';
import { proceduresOf, useTakeTime } from '@/features/booking/flow';
import { NoFreeTimeCard } from '@/features/booking/NoFreeTimeCard';
import { pickStateOf, staleText, type TimePick } from '@/features/booking/pick';
import { hoursOf } from '@/features/booking/slots';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { SuggestionCard } from '@/features/booking/SuggestionCard';
import {
  finishLabel,
  repeatsOf,
  repeatWarning,
  sameSlot,
  shownTimes,
  suggestionText,
  timeStepView,
  type PickedProcedure,
} from '@/features/booking/timeStep';
import { WeekStrip } from '@/features/day/WeekStrip';
import { dayKeyOf } from '@/format/date';
import { joinWithDots, lowerFirst } from '@/format/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DisabledReason } from '@/ui/DisabledReason';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 3 of a new booking, "Коли …?": a time for each picked procedure in turn (2.4, 2.5, 4.3).
const TimeStep = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft, pick, browse } = useBookingDraft();
  const { takeTime, saving } = useTakeTime();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const bottomSpace = useBottomSpace();
  const { index: indexParam } = useLocalSearchParams<{ index?: string }>();

  const procedures = proceduresOf(draft, data.services, data.serviceAddons);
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
  const patient = knownPatient(draft, data.patients);
  // The booking being corrected does not stand in its own way.
  const appointments = withoutBooking(data.appointments, draft.correcting);
  const schedule = { ...data, appointments };
  const view = timeStepView(schedule, service, day, data.now, patient?.id ?? null, others, previous);
  const suggestion = view.kind === 'times' ? view.suggestion : null;
  // Only a time on the day shown counts: her own pick, else the suggested one. A time on a day she is
  // not looking at is never booked from this screen.
  const picked = draft.picks[service.id]?.day === day ? draft.picks[service.id] : undefined;
  // Her pick may have passed or been taken since; nothing else is chosen for her then. Not judged while
  // saving, when the visits being written stand on their own times.
  const pickState =
    picked && !saving
      ? pickStateOf(
          withoutBooking(appointments, draft.booking),
          picked,
          { roomId: service.roomId, durationMin: service.durationMin, patientId: patient?.id ?? null },
          data.now,
        )
      : 'free';
  const chosen: TimePick | null = picked
    ? pickState === 'free'
      ? picked
      : null
    : suggestion?.slot.day === day
      ? suggestion.slot
      : null;
  const times = shownTimes(view, chosen);

  const room = data.rooms.find(({ id }) => id === service.roomId);
  if (!room) {
    throw new Error(`Service ${service.id} has no room ${service.roomId}`);
  }
  const repeats = patient ? repeatsOf(appointments, patient.id, service.id, day) : [];
  const warning = patient && repeats.length > 0 ? repeatWarning(patient.name, service, day, today, repeats) : null;
  const next = procedures[index + 1];

  // A full or closed day has nothing to save (4.3): the way on is the suggestion or "Інший час".
  const hasBar = view.kind === 'times' && (view.free.length > 0 || chosen !== null);

  const choose = (slot: TimePick) => {
    // A tap on the chosen time keeps what was accepted with it.
    pick(service.id, chosen && sameSlot(chosen, slot) ? chosen : slot);
    if (slot.day !== day) browse(slot.day);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title={`Коли ${lowerFirst(service.name)}?`}
        subtitle={
          procedures.length > 1
            ? joinWithDots(`Крок 3 з ${BOOKING_STEPS}`, `послуга ${index + 1} з ${procedures.length}`)
            : `Крок 3 з ${BOOKING_STEPS}`
        }
        onBack={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          // With no bar under it, the scroll itself keeps clear of the system navigation.
          paddingBottom: (hasBar ? space.lg : bottomSpace) + toastSpace,
          gap: space.md,
        }}
      >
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
        {picked && pickState !== 'free' && (
          <View accessibilityLiveRegion="polite">
            <Banner tone="warning">
              <Text weight="bold" color="warningText">
                {staleText(pickState, picked.time)}
              </Text>
            </Banner>
          </View>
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
            {/* Pushed over the flow, so "Назад" returns to the booking being filled in. */}
            <Button
              label="Відкрити налаштування"
              variant="secondary"
              onPress={() => router.push({ pathname: '/clinic/room/[id]', params: { id: room.id } })}
            />
          </Card>
        ) : (
          <>
            {view.free.length === 0 && (
              <NoFreeTimeCard day={day} roomName={room.name} closed={!hoursOf(data, service.roomId, day)} />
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
      {hasBar && (
        <BottomBar>
          {!chosen && <DisabledReason reason="Виберіть час" />}
          <Button
            label={next ? `Далі — ${next.name}` : finishLabel(procedures.length)}
            icon={next ? undefined : Check}
            size="large"
            disabled={!chosen}
            onPress={() => chosen && takeTime(index, chosen, 'push')}
          />
        </BottomBar>
      )}
    </View>
  );
};

export default TimeStep;
