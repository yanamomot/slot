import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, View, type ViewInstance } from 'react-native';

import { useData } from '@/data/store';
import { BookingNote } from '@/features/day/BookingNote';
import { BreakRow, ClosureRow } from '@/features/day/BreakRow';
import { useAuth } from '@/features/auth/AuthProvider';
import { ClockNotice } from '@/features/clock/ClockNotice';
import { DayHeader } from '@/features/day/DayHeader';
import { EmptyDay } from '@/features/day/EmptyDay';
import { FirstRun } from '@/features/day/FirstRun';
import { MarkSheet } from '@/features/day/MarkSheet';
import { PastToggle } from '@/features/day/PastToggle';
import { PastVisitCard } from '@/features/day/PastVisitCard';
import { TimeGroupCard } from '@/features/day/TimeGroupCard';
import {
  buildDayView,
  isDayOffWithoutVisits,
  roomFilterAfter,
  type DayRow,
  type DayView,
} from '@/features/day/dayView';
import { useCalls } from '@/features/calls/CallsProvider';
import { buildRemindersView } from '@/features/reminders/remindersView';
import { useHint } from '@/features/hints/useHint';
import { SyncNotice } from '@/features/sync/SyncNotice';
import { useSync } from '@/features/sync/SyncProvider';
import { UpdateNotice } from '@/features/updates/UpdateNotice';
import { dayKeyOf, formatDuration, isDayKey, type DayKey } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { FilterChip } from '@/ui/FilterChip';
import { Hint } from '@/ui/Hint';
import { Text } from '@/ui/Text';

const subtitleOf = (view: DayView): string => {
  if (view.total === 0) return 'Записів немає';
  if (view.kind === 'today') return joinWithDots('Сьогодні', countAppointments(view.total));
  if (view.kind === 'past') return joinWithDots('Минулий день', countAppointments(view.total));
  return countAppointments(view.total);
};

// The day (2.1, 7.1, 7.5, 7.6): the week strip, the visits of one day and what to do with them.
const DayScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const sync = useSync();
  const { signIn } = useAuth();
  const { callerIdOn } = useCalls();
  const { space } = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = dayKeyOf(data.now);
  const picked: DayKey = params.date !== undefined && isDayKey(params.date) ? params.date : today;
  // Left open on today, the calendar turns with the clock at midnight, so the morning screen is the new
  // day and not yesterday's list. The screen keeps that turn itself: params can only be set on the screen
  // on top, which at midnight may be another one. A new date from a tap or a screen ends it.
  const [seenToday, setSeenToday] = useState(today);
  const [rolledParam, setRolledParam] = useState<{ date: string | undefined } | null>(null);
  const rolled = rolledParam !== null && rolledParam.date === params.date;
  const day = rolled ? today : picked;
  if (seenToday !== today) {
    setSeenToday(today);
    if (day === seenToday) setRolledParam({ date: params.date });
  } else if (rolledParam !== null && !rolled) {
    setRolledParam(null);
  }

  const [roomId, setRoomId] = useState<string | null>(null);
  const [pastOpen, setPastOpen] = useState(false);
  const [markRow, setMarkRow] = useState<DayRow | null>(null);

  // A booking or a move in another room must not vanish behind the filter.
  const [seenPlaced, setSeenPlaced] = useState(data.justPlaced);
  if (seenPlaced !== data.justPlaced) {
    setSeenPlaced(data.justPlaced);
    setRoomId(roomFilterAfter(roomId, data.justPlaced, data.appointments));
  }

  // Cached by hand: the hooks below keep the React Compiler from doing it, and the past toggle, the mark
  // sheet and the toast would build the day again.
  const view = useMemo(() => buildDayView(data, day, roomId), [data, day, roomId]);
  const reminders = useMemo(() => (view.kind === 'today' ? buildRemindersView(data) : null), [data, view.kind]);
  const setAttended = (row: DayRow, attended: boolean | null) => data.setAttended(row.appointment.id, attended);
  const filters = [{ id: null, name: 'Усі' }, ...data.rooms.filter((room) => !room.hidden)];
  const hasVisits = view.past.length + view.current.length + view.upcoming.length > 0;
  const callRound =
    reminders && reminders.rows.length > 0 ? (
      <Button
        label={joinWithDots('Обдзвонити на завтра', reminders.rows.length)}
        variant="secondary"
        onPress={() => router.push('/reminders')}
      />
    ) : null;
  const shownRooms = new Set(filters.map(({ id }) => id));
  const canBook = data.services.some((service) => !service.hidden && shownRooms.has(service.roomId));
  // Nothing to book and nothing booked: the first start (13.1). Visits left after every procedure was
  // hidden still show, under a grey "+ Записати".
  const firstRun = !canBook && view.total === 0;
  // Why «Записати» is not there or grey; the first start says it in its own words (13.1).
  const bookingBlock = view.kind === 'past' ? 'past' : !canBook && !firstRun ? 'noServices' : null;
  const filterRoom = data.rooms.find((room) => room.id === roomId);
  const bookRef = useRef<ViewInstance>(null);
  // A day gone by has no "+ Записати", so the hint waits for another day.
  const hint = useHint('day', canBook && view.kind !== 'past');

  return (
    <View style={{ flex: 1 }}>
      <DayHeader
        day={day}
        today={today}
        subtitle={firstRun && view.kind === 'today' ? 'Сьогодні' : subtitleOf(view)}
        past={view.kind === 'past'}
        sync={sync.state}
        // With no room yet every day would read as closed; on the first start they are plain days (13.1).
        isClosed={(item) => !firstRun && isDayOffWithoutVisits(data, item)}
        onSelect={(next) => {
          setRolledParam(null);
          router.setParams({ date: next });
        }}
        canBook={canBook}
        bookRef={bookRef}
      />
      {/* Only the header stays put: at a large font the notices and chips would leave the visits no room. */}
      <ToastScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: space.md }}>
        {bookingBlock && <BookingNote block={bookingBlock} />}
        <ClockNotice />
        {sync.state.kind !== 'saved' && (
          <View style={{ paddingTop: space.lg, paddingHorizontal: space.lg }}>
            <SyncNotice state={sync.state} onSignIn={() => void signIn()} />
          </View>
        )}
        <UpdateNotice />
        {!firstRun && (
          <View style={{ paddingTop: space.lg, paddingBottom: space.md }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup">
              <View style={{ flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg }}>
                {filters.map((filter) => (
                  <FilterChip
                    key={filter.id ?? 'all'}
                    label={filter.name}
                    selected={filter.id === roomId}
                    onPress={() => setRoomId(filter.id)}
                  />
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        {hasVisits ? (
          <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
            {view.kind === 'today' && view.past.length > 0 && (
              <PastToggle count={view.past.length} open={pastOpen} onToggle={() => setPastOpen((open) => !open)} />
            )}

            {(view.kind === 'past' || pastOpen) &&
              view.past.map((row) => (
                <PastVisitCard
                  key={row.appointment.id}
                  row={row}
                  today={today}
                  onChangeMark={setMarkRow}
                  onSetAttended={setAttended}
                />
              ))}

            {callRound}

            {view.current.map((group) => (
              <TimeGroupCard key={group.startsAt} group={group} now justAdded={data.justAdded} />
            ))}

            {view.minutesToNext !== null && (
              <Text variant="caption" weight="semibold" color="textMuted" style={{ paddingLeft: space.xs }}>
                Наступні через {formatDuration(view.minutesToNext)}
              </Text>
            )}

            {view.upcoming.map((item) =>
              item.kind === 'group' ? (
                <TimeGroupCard key={item.group.startsAt} group={item.group} now={false} justAdded={data.justAdded} />
              ) : item.kind === 'break' ? (
                <BreakRow key={`break-${item.item.room.id}-${item.item.start}`} item={item.item} />
              ) : (
                <ClosureRow key={item.item.id} item={item.item} />
              ),
            )}
          </View>
        ) : firstRun ? (
          // A first room comes before any procedure (10.1); with rooms already there, their list (9.1).
          <FirstRun
            hasRoom={filters.length > 1}
            onOpenSettings={() =>
              filters.length > 1
                ? router.push('/clinic/services')
                : router.push({ pathname: '/clinic/room/[id]', params: { id: 'new' } })
            }
          />
        ) : (
          <>
            {/* Tomorrow's calls do not depend on today: an empty day or room filter keeps the way to them. */}
            {callRound && <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>{callRound}</View>}
            <EmptyDay
              day={day}
              past={view.kind === 'past'}
              closures={view.upcoming.flatMap((item) => (item.kind === 'closure' ? [item.item] : []))}
              closedWhole={view.closedWhole}
              dayOff={view.dayOff}
              onBook={canBook ? () => router.push({ pathname: '/book/[day]/patient', params: { day } }) : null}
              filtered={
                filterRoom && view.hidden > 0
                  ? { roomName: filterRoom.name, hidden: view.hidden, onShowAll: () => setRoomId(null) }
                  : null
              }
            />
          </>
        )}
      </ToastScrollView>

      <MarkSheet row={markRow} onSetAttended={setAttended} onClose={() => setMarkRow(null)} />
      <Hint
        visible={hint.visible}
        target={bookRef}
        title="Щоб записати пацієнта"
        // The number fills in by itself only while the phone lets the app see who calls.
        body={
          callerIdOn === true
            ? 'Натисніть «+ Записати» вгорі праворуч. Номер того, хто дзвонить, підставиться сам.'
            : 'Натисніть «+ Записати» вгорі праворуч.'
        }
        onDismiss={hint.dismiss}
      />
    </View>
  );
};

export default DayScreen;
