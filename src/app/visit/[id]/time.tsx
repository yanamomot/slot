import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight } from 'lucide-react-native';
import { useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MOVE_STEPS } from '@/config';
import { useData } from '@/data/store';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { hoursOf } from '@/features/booking/slots';
import { SuggestionCard } from '@/features/booking/SuggestionCard';
import { timeStepView } from '@/features/booking/timeStep';
import { visitRow } from '@/features/day/dayView';
import { WeekStrip } from '@/features/day/WeekStrip';
import { useMoveDraft } from '@/features/move/draft';
import { dayKeyOf, formatAt, formatDayAccusative, formatShortDate, formatTime, isoAt } from '@/format/date';
import { formatPrice } from '@/format/money';
import { joinWithDots, NBSP, shortNameOf, surnameOf } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 2 of a move, "Перенести · дата" (5.3): a new day and time; the toast offers "Відмінити" (5.5).
const MoveTime = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { draft, browse, pick } = useMoveDraft();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  // A second tap on "Перенести" before the day opens must not move the visit twice (specification).
  const moving = useRef(false);

  const { appointment, patient } = visitRow(data, id);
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
  const view = timeStepView(others, service, day, data.now, [], undefined);
  const chosen = draft.slot?.day === day ? draft.slot : null;
  const unchanged =
    chosen !== null && service.id === appointment.serviceId && isoAt(chosen.day, chosen.time) === appointment.startsAt;
  const full = view.kind === 'no_hours' || view.free.length === 0;

  const move = () => {
    if (!chosen || moving.current) return;
    moving.current = true;
    const previous = data.move(appointment.id, { serviceId: service.id, startsAt: isoAt(chosen.day, chosen.time) });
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
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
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
      {!full && (
        <View
          style={{
            gap: space.sm,
            paddingHorizontal: space.lg,
            paddingTop: space.md,
            paddingBottom: insets.bottom + space.xl,
          }}
        >
          {chosen && (
            <Text style={{ textAlign: 'center' }}>
              Стане: <Text weight="bold">{joinWithDots(formatShortDate(chosen.day), chosen.time)}</Text>
              {`${NBSP}· ${formatPrice(service.priceKop)}`}
            </Text>
          )}
          <Button label="Перенести" icon={ArrowLeftRight} size="large" disabled={!chosen || unchanged} onPress={move} />
        </View>
      )}
    </View>
  );
};

export default MoveTime;
