import { Lock } from '@/ui/icons';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { changesFrom } from '@/data/clinicChange';
import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import type { Appointment, Closure } from '@/data/types';
import { hoursOf } from '@/features/booking/slots';
import { WeekStrip } from '@/features/day/WeekStrip';
import { isClosedDay } from '@/features/day/dayView';
import { AffectedVisits } from '@/features/settings/AffectedVisits';
import { useChange } from '@/features/settings/change';
import { isCloseDraftChanged, useCloseDraft, type CloseEdge } from '@/features/settings/closeDraft';
import {
  closeBlocker,
  closureLine,
  closureOf,
  closureWhen,
  comingClosures,
  daysBetween,
  hasVisitsBetween,
  rangeText,
  roomsText,
} from '@/features/settings/closures';
import { conflictsOf } from '@/features/settings/conflicts';
import { TimeBox } from '@/features/settings/TimeBox';
import { TimeSheet } from '@/features/settings/TimeSheet';
import { useClinicSave } from '@/features/settings/useClinicSave';
import { dayKeyOf, formatDayAccusative, formatShortDate } from '@/format/date';
import { countAppointments, pluralUk } from '@/format/plural';
import { capitalize } from '@/format/text';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DisabledReason } from '@/ui/DisabledReason';
import { FilterChip } from '@/ui/FilterChip';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { RadioOption } from '@/ui/RadioOption';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { Tappable } from '@/ui/Tappable';

/** "Перенести обидва й закрити" (11.4). */
const moveLabel = (count: number): string =>
  count === 1 ? 'Перенести й закрити' : count === 2 ? 'Перенести обидва й закрити' : 'Перенести всі й закрити';

// "Закрити день або час" (11.1, 11.6): a part of one day or a range of days, in one room or all of them.
// It always asks first (11.3); the visits under the closure are moved (11.4). Closures not over yet are
// listed under the form, each with "Відкрити знову".
const CloseTime = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { offerUndo } = useUndo();
  const { start } = useChange();
  const saveClosure = useClinicSave('leave');
  const saveReopen = useClinicSave('stay');
  const { draft, update } = useCloseDraft();
  const { colors, radius, space } = useTheme();
  const toastSpace = useToastSpace();
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // The closure "Відкрити" asks about; it stays while the sheet fades out.
  const [reopening, setReopening] = useState<Closure | null>(null);
  const [reopenAsked, setReopenAsked] = useState(false);
  const [editing, setEditing] = useState<'start' | 'end' | null>(null);
  // The sheet stays mounted after it closes, so it can fade out; editing keeps what it showed.
  const [sheetOpen, setSheetOpen] = useState(false);
  const edit = (next: NonNullable<typeof editing>) => {
    setEditing(next);
    setSheetOpen(true);
  };

  const today = dayKeyOf(data.now);
  const room = data.rooms.find(({ id }) => id === draft.room) ?? null;
  const blocker = closeBlocker(draft);
  const ready = blocker === null;
  // The id is made only when the closure is saved; checking the visits needs none.
  const withClosure = (id: string) => ({ ...data.clinic, closures: [...data.clinic.closures, closureOf(draft, id)] });
  // The visits the closure would move: told under the dates before she asks, and listed in the question.
  // Two passes over every coming visit, so only a new draft, new records or a new minute count them again,
  // not a toast or a re-render of the screen.
  const { clinic, now } = data;
  const under: Appointment[] = useMemo(
    () =>
      ready ? conflictsOf(clinic, { ...clinic, closures: [...clinic.closures, closureOf(draft, 'pending')] }, now) : [],
    [ready, clinic, draft, now],
  );
  const who = roomsText(room);
  const when =
    draft.mode === 'days'
      ? rangeText(draft.from, draft.to)
      : `в ${formatDayAccusative(draft.day)}, ${draft.start}–${draft.end}`;
  const noVisits = !hasVisitsBetween(data.appointments, room?.id ?? null, draft.from, draft.to);
  const openCalendar = (edge: CloseEdge) => router.push({ pathname: '/clinic/close/calendar', params: { edge } });
  // "Назад" with a room, a time or dates chosen asks before dropping them.
  const leave = () => {
    if (isCloseDraftChanged(draft, today)) setLeaving(true);
    else router.back();
  };
  useBackPress(leave);

  const close = async () => {
    setConfirm(false);
    const apply = changesFrom(data.clinic, withClosure(data.newId()));
    if (under.length > 0) {
      start(
        {
          apply,
          conflicts: under,
          returnTo: '/settings',
          subtitle: `${countAppointments(under.length)} ${pluralUk(under.length, ['потрапляє', 'потрапляють', 'потрапляють'])} під закриття`,
          saveLabel: moveLabel(under.length),
          done: `${who} закрито`,
        },
        data.clinic,
        data.now,
      );
      router.push('/clinic/conflicts');
      return;
    }
    await saveClosure(apply, (revert) => {
      offerUndo({ text: `${capitalize(who)} закрито`, detail: when, undo: () => data.revertClinic(revert) });
      router.dismissTo('/settings');
    });
  };
  const closedRooms = (closure: Closure) =>
    roomsText(closure.roomId === null ? null : lookup(data.rooms, closure.roomId, 'room'));
  const reopen = async (closure: Closure) => {
    setReopenAsked(false);
    const before = data.clinic;
    const without = { ...before, closures: before.closures.filter(({ id }) => id !== closure.id) };
    await saveReopen(changesFrom(before, without), (revert) =>
      offerUndo({
        text: `${capitalize(closedRooms(closure))} відкрито`,
        detail: closureWhen(closure),
        undo: () => data.revertClinic(revert),
      }),
    );
  };
  const closures = comingClosures(data.closures, today);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Закрити день або час" onBack={leave} />
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: space.lg + toastSpace,
          gap: space.md,
        }}
      >
        <View style={{ gap: space.sm }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Кабінет
          </Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <FilterChip
              label="Усі"
              selected={draft.room === 'all'}
              checkWhenSelected
              onPress={() => update({ room: 'all' })}
            />
            {data.rooms
              .filter(({ hidden }) => !hidden)
              .map((item) => (
                <FilterChip
                  key={item.id}
                  label={item.name}
                  selected={draft.room === item.id}
                  checkWhenSelected
                  onPress={() => update({ room: item.id })}
                />
              ))}
          </View>
        </View>
        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          <RadioOption
            label="Цілі дні"
            hint="Один або кілька: вихідний, відпустка, свято"
            selected={draft.mode === 'days'}
            onPress={() => update({ mode: 'days' })}
          />
          <RadioOption
            label="Частину дня"
            hint="Наприклад, лікар піде раніше"
            selected={draft.mode === 'time'}
            onPress={() => update({ mode: 'time' })}
          />
        </View>
        {draft.mode === 'time' && (
          <View style={{ gap: space.sm }}>
            <Text variant="caption" weight="semibold" color="textMuted">
              День
            </Text>
            <WeekStrip
              day={draft.day}
              today={today}
              isClosed={(day) => (room ? !hoursOf(data, room.id, day) : isClosedDay(data, day))}
              pastDisabled
              onSelect={(day) => update({ day })}
              onOpenCalendar={() => openCalendar('day')}
            />
          </View>
        )}
        {draft.mode === 'time' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <TimeBox
              time={draft.start}
              accessibilityLabel="З"
              invalid={draft.start >= draft.end}
              onPress={() => edit('start')}
            />
            <Text color="textMuted">—</Text>
            <TimeBox
              time={draft.end}
              accessibilityLabel="До"
              invalid={draft.start >= draft.end}
              onPress={() => edit('end')}
            />
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            <Text variant="caption" weight="semibold" color="textMuted">
              Дні
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              {(['from', 'to'] as const).map((edge, index) => (
                <View key={edge} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  {index === 1 && <Text color="textMuted">—</Text>}
                  <Card style={{ flex: 1, borderColor: colors.borderInput }}>
                    <Tappable
                      accessibilityRole="button"
                      accessibilityLabel={`${edge === 'from' ? 'З' : 'По'}: ${formatShortDate(draft[edge])}`}
                      onPress={() => openCalendar(edge)}
                      style={{
                        alignItems: 'center',
                        paddingVertical: space.sm,
                        borderRadius: radius.md,
                        overflow: 'hidden',
                      }}
                    >
                      <Text variant="caption" color="textMuted">
                        {edge === 'from' ? 'з' : 'по'}
                      </Text>
                      <Text weight="bold">{formatShortDate(draft[edge])}</Text>
                    </Tappable>
                  </Card>
                </View>
              ))}
            </View>
            <Text variant="caption" color="textMuted">
              Закриється {daysBetween(draft.from, draft.to)}{' '}
              {pluralUk(daysBetween(draft.from, draft.to), ['день', 'дні', 'днів'])}.
              {noVisits ? ' Записів у ці дні немає.' : ''}
              {under.length > 0
                ? ` У ці дні ${countAppointments(under.length)}. Перед закриттям запропонуємо перенести їх.`
                : ''}
            </Text>
          </View>
        )}
        {closures.length > 0 && (
          <View style={{ gap: space.sm, paddingTop: space.md }}>
            <Text variant="caption" weight="bold" color="textMuted" accessibilityRole="header">
              УЖЕ ЗАКРИТО
            </Text>
            {closures.map((closure) => (
              <Card
                key={closure.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  paddingVertical: space.xs,
                  paddingHorizontal: space.lg,
                }}
              >
                <Text style={{ flex: 1 }}>{closureLine(closure, data.rooms)}</Text>
                <Button
                  label="Відкрити знову"
                  accessibilityLabel={`Відкрити знову: ${closureLine(closure, data.rooms)}`}
                  variant="soft"
                  onPress={() => {
                    setReopening(closure);
                    setReopenAsked(true);
                  }}
                />
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
      <BottomBar>
        {blocker !== null && <DisabledReason reason={blocker} />}
        <Button
          label={draft.mode === 'days' ? 'Закрити ці дні' : 'Закрити цей час'}
          icon={Lock}
          size="large"
          disabled={!ready}
          onPress={() => setConfirm(true)}
        />
      </BottomBar>

      <BottomSheet visible={confirm} onClose={() => setConfirm(false)} title={`Закрити ${who} ${when}?`}>
        {under.length > 0 && <AffectedVisits visits={under} withWeekday={draft.mode === 'days'} />}
        <Button label={under.length > 0 ? 'Далі — вибрати новий час' : 'Так, закрити'} size="large" onPress={close} />
        <Button label="Ні, не закривати" variant="outline" size="large" onPress={() => setConfirm(false)} />
      </BottomSheet>
      {reopening && (
        <BottomSheet
          visible={reopenAsked}
          onClose={() => setReopenAsked(false)}
          title={`Відкрити ${closedRooms(reopening)}?`}
          subtitle={closureWhen(reopening)}
        >
          <Button label="Так, відкрити" size="large" onPress={() => reopen(reopening)} />
          <Button label="Ні, залишити" variant="outline" size="large" onPress={() => setReopenAsked(false)} />
        </BottomSheet>
      )}
      <LeaveSheet
        visible={leaving}
        subtitle="Вибрані кабінет, дні й час не збережуться."
        onLeave={() => {
          setLeaving(false);
          router.back();
        }}
        onStay={() => setLeaving(false)}
      />
      {editing && (
        <TimeSheet
          visible={sheetOpen}
          title={editing === 'start' ? 'З' : 'До'}
          value={draft[editing]}
          onChange={(time) => update({ [editing]: time })}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </View>
  );
};

export default CloseTime;
