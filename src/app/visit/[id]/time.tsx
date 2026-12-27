import { Redirect, useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight } from 'lucide-react-native';
import { useRef } from 'react';
import { ScrollView, View } from 'react-native';

import { MOVE_STEPS } from '@/config';
import { useData } from '@/data/store';
import { canChange } from '@/data/visit';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { NoFreeTimeCard } from '@/features/booking/NoFreeTimeCard';
import { hoursOf } from '@/features/booking/slots';
import { SuggestionCard } from '@/features/booking/SuggestionCard';
import { sameAddons, withPicks } from '@/features/booking/addons';
import { timeStepView } from '@/features/booking/timeStep';
import { visitRow } from '@/features/day/dayView';
import { WeekStrip } from '@/features/day/WeekStrip';
import { useMoveDraft } from '@/features/move/draft';
import { dayKeyOf, formatAt, formatShortDate, formatTime, isoAt } from '@/format/date';
import { formatPrice } from '@/format/money';
import { joinWithDots, NBSP, shortNameOf, surnameOf } from '@/format/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 2 of a move, "Перенести · дата" (5.3): a new day and time; the toast offers "Відмінити" (5.5).
const MoveTime = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { draft, browse, pick } = useMoveDraft();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  // A second tap on "Перенести" before the day opens must not move the visit twice (specification).
  const moving = useRef(false);

  const { appointment, patient } = visitRow(data, id);
  // Left open past midnight, the visit became a day gone by: there is nothing to move any more.
  if (!canChange(appointment, data.now)) return <Redirect href={{ pathname: '/visit/[id]', params: { id } }} />;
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
  const chosen = draft.slot?.day === day ? draft.slot : null;
  const unchanged =
    chosen !== null &&
    service.id === appointment.serviceId &&
    isoAt(chosen.day, chosen.time) === appointment.startsAt &&
    sameAddons(draft.addons, appointment.addons);
  const full = view.kind === 'no_hours' || view.free.length === 0;
  const hasBar = !full;

  const move = async () => {
    if (!chosen || moving.current) return;
    moving.current = true;
    const previous = await data.move(appointment.id, {
      serviceId: service.id,
      startsAt: isoAt(chosen.day, chosen.time),
      addons: draft.addons,
    });
    if (!previous) {
      // Not saved: the screen stays, and "Перенести" can be tapped again.
      moving.current = false;
      return;
    }
    data.offerUndo({
      text: `${surnameOf(patient.name)} перенесено на`,
      detail: `${formatShortDate(chosen.day)}, ${chosen.time}`,
      undo: () => data.restore(previous),
    });
    router.dismissTo({ pathname: '/', params: { date: oldDay } });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Перенести · дата"
        subtitle={joinWithDots(`Крок 2 з ${MOVE_STEPS}`, shortNameOf(patient.name))}
        onBack={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          // With no bar under it, the scroll itself keeps clear of the system navigation.
          paddingBottom: hasBar ? space.lg : bottomSpace,
          gap: space.md,
        }}
      >
        <StepProgress step={2} total={MOVE_STEPS} />
        <Card style={{ paddingVertical: space.md, paddingHorizontal: space.lg }}>
          <Text color="textMuted">
            Було:{' '}
            <Text weight="semibold" color="textMuted" style={{ textDecorationLine: 'line-through' }}>
              {joinWithDots(formatShortDate(oldDay), formatTime(appointment.startsAt))}
            </Text>
          </Text>
        </Card>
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
            <NoFreeTimeCard day={day} roomName={room.name} closed={!hoursOf(data, service.roomId, day)} />
            {view.kind === 'times' && view.suggestion && (
              <SuggestionCard
                label="Найближче вільне"
                value={`${formatShortDate(view.suggestion.slot.day)} ${formatAt(view.suggestion.slot.time)}`}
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
      </ScrollView>
      {hasBar && (
        <BottomBar>
          {chosen && (
            <Text style={{ textAlign: 'center' }}>
              Стане: <Text weight="bold">{joinWithDots(formatShortDate(chosen.day), chosen.time)}</Text>
              {`${NBSP}· ${formatPrice(withPicks(service, draft.addons).priceKop)}`}
            </Text>
          )}
          <Button label="Перенести" icon={ArrowLeftRight} size="large" disabled={!chosen || unchanged} onPress={move} />
        </BottomBar>
      )}
    </View>
  );
};

export default MoveTime;
