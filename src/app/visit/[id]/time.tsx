import { useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight } from '@/ui/icons';
import { View } from 'react-native';

import { MOVE_STEPS } from '@/config';
import { useData } from '@/data/store';
import { canChange } from '@/data/visit';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { NoFreeTimeCard } from '@/features/booking/NoFreeTimeCard';
import { pickStateOf, staleText } from '@/features/booking/pick';
import { StaleTimeBanner } from '@/features/booking/StaleTimeBanner';
import { hoursOf } from '@/data/slots';
import { SuggestionCard } from '@/features/booking/SuggestionCard';
import { withPicks } from '@/features/booking/addons';
import { nearestText, repeatsOf, repeatWarning, timeStepView } from '@/features/booking/timeStep';
import { visitRow } from '@/features/day/dayView';
import { WeekStrip } from '@/features/day/WeekStrip';
import { useMoveDraft } from '@/features/move/draft';
import { useMoveVisit } from '@/features/move/useMoveVisit';
import { DismissTo } from '@/features/navigation/DismissTo';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { dayKeyOf, formatShortDate, formatTime } from '@/format/date';
import { formatPrice } from '@/format/money';
import { joinWithDots, NBSP, shortNameOf } from '@/format/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DisabledReason } from '@/ui/DisabledReason';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 2 of a move, "Перенести · дата й час" (5.3): a new day and time; the toast offers "Відмінити" (5.5).
const MoveTime = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { draft, browse, pick } = useMoveDraft();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  const { move, keeps } = useMoveVisit(id);

  const { appointment, patient } = visitRow(data, id);
  // Left open past midnight, the visit became a day gone by: there is nothing to move any more.
  // Cancelled meanwhile (a sync), or its day passed while open: TalkBack hears only the card's header.
  if (!canChange(appointment, data.now))
    return (
      <DismissTo
        href={`/visit/${id}`}
        announce={appointment.status === 'active' ? 'Запис уже не можна перенести.' : 'Запис скасовано.'}
      />
    );
  const service = data.services.find((item) => item.id === draft.serviceId);
  const room = service && data.rooms.find((item) => item.id === service.roomId);
  if (!service || !room) {
    throw new Error(`No service or room for ${draft.serviceId}`);
  }
  const today = dayKeyOf(data.now);
  const day = draft.browseDay;
  const oldDay = dayKeyOf(appointment.startsAt);
  // The visit does not stand in its own way: its time is free for it.
  const others = { ...data, appointments: data.appointments.filter((item) => item.id !== appointment.id) };
  const view = timeStepView(
    others,
    withPicks(service, draft.addons),
    day,
    data.now,
    appointment.patientId,
    [],
    undefined,
  );
  const picked = draft.slot?.day === day ? draft.slot : null;
  const pickState = picked
    ? pickStateOf(
        others.appointments,
        picked,
        {
          roomId: service.roomId,
          durationMin: withPicks(service, draft.addons).durationMin,
          patientId: appointment.patientId,
        },
        data.now,
      )
    : 'free';
  const chosen = pickState === 'free' ? picked : null;
  const unchanged = chosen !== null && keeps(chosen);
  const full = view.kind === 'no_hours' || view.free.length === 0;
  const hasBar = !full;
  const repeats = repeatsOf(others.appointments, patient.id, service.id, day);
  const warning = repeats.length > 0 ? repeatWarning(patient.name, service, day, today, repeats) : null;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Перенести · дата й час"
        subtitle={joinWithDots(`Крок 2 з ${MOVE_STEPS}`, shortNameOf(patient.name))}
        onBack={() => router.back()}
      />
      <ToastScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          // With no bar under it, the scroll itself keeps clear of the system navigation.
          paddingBottom: hasBar ? space.lg : bottomSpace,
          gap: space.md,
        }}
      >
        <StepProgress step={2} total={MOVE_STEPS} />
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
        <Card style={{ paddingVertical: space.md, paddingHorizontal: space.lg }}>
          <Text color="textMuted">
            Було:{' '}
            <Text weight="semibold" color="textMuted" style={{ textDecorationLine: 'line-through' }}>
              {joinWithDots(formatShortDate(oldDay), formatTime(appointment.startsAt))}
            </Text>
          </Text>
        </Card>
        {picked && pickState !== 'free' && <StaleTimeBanner message={staleText(pickState, picked.time)} />}
        <WeekStrip
          day={day}
          today={today}
          isClosed={(item) => !hoursOf(data, service.roomId, item)}
          pastDisabled
          onSelect={browse}
          onOpenCalendar={() => router.push({ pathname: '/visit/[id]/calendar', params: { id } })}
        />
        {full ? (
          <>
            {view.kind === 'no_hours' ? (
              <Card style={{ padding: space.lg, gap: space.md }}>
                <Text weight="bold">У цього кабінету ще не задано годин роботи</Text>
                <Button
                  label="Відкрити налаштування"
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/clinic/room/[id]', params: { id: room.id } })}
                />
              </Card>
            ) : (
              <NoFreeTimeCard day={day} roomName={room.name} reason={view.noFree ?? 'closed'} />
            )}
            {view.kind === 'times' && view.suggestion && (
              <SuggestionCard
                label="Найближче вільне"
                value={nearestText(view.suggestion.slot, today)}
                selected={false}
                onPress={() => {
                  if (!view.suggestion) return;
                  pick(view.suggestion.slot);
                  browse(view.suggestion.slot.day);
                }}
              />
            )}
          </>
        ) : (
          view.kind === 'times' && (
            <FreeTimes
              day={day}
              times={view.free}
              selected={chosen?.time ?? null}
              onPick={(time) => pick({ day, time })}
            />
          )
        )}
        {view.kind === 'times' && (
          <Button
            label="Інший час вручну…"
            variant="soft"
            style={{ alignSelf: 'flex-start' }}
            onPress={() =>
              router.push({ pathname: '/visit/[id]/manual', params: { id, ...(chosen ? { at: chosen.time } : {}) } })
            }
          />
        )}
      </ToastScrollView>
      {hasBar && (
        <BottomBar>
          {unchanged ? (
            <DisabledReason reason="Це теперішній час запису. Виберіть інший." />
          ) : chosen ? (
            <Text style={{ textAlign: 'center' }}>
              Стане: <Text weight="bold">{joinWithDots(formatShortDate(chosen.day), chosen.time)}</Text>
              {`${NBSP}· ${formatPrice(withPicks(service, draft.addons).priceKop)}`}
            </Text>
          ) : (
            <DisabledReason reason="Виберіть новий час" />
          )}
          <Button
            label="Перенести"
            icon={ArrowLeftRight}
            size="large"
            disabled={!chosen || unchanged}
            onPress={() => chosen && move(chosen)}
          />
        </BottomBar>
      )}
    </View>
  );
};

export default MoveTime;
