import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useData } from '@/data/store';
import { BreakRow } from '@/features/day/BreakRow';
import { useAuth } from '@/features/auth/AuthProvider';
import { DayHeader } from '@/features/day/DayHeader';
import { EmptyDay } from '@/features/day/EmptyDay';
import { MarkSheet } from '@/features/day/MarkSheet';
import { PastToggle } from '@/features/day/PastToggle';
import { PastVisitCard } from '@/features/day/PastVisitCard';
import { TimeGroupCard } from '@/features/day/TimeGroupCard';
import { buildDayView, isClosedDay, type DayRow, type DayView } from '@/features/day/dayView';
import { buildRemindersView } from '@/features/reminders/remindersView';
import { SyncNotice } from '@/features/sync/SyncNotice';
import { useSync } from '@/features/sync/SyncProvider';
import { dayKeyOf, formatDuration, isDayKey, type DayKey } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { FilterChip } from '@/ui/FilterChip';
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
  const { space } = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = dayKeyOf(data.now);
  const day: DayKey = params.date !== undefined && isDayKey(params.date) ? params.date : today;

  const [roomId, setRoomId] = useState<string | null>(null);
  const [pastOpen, setPastOpen] = useState(false);
  const [markRow, setMarkRow] = useState<DayRow | null>(null);

  const view = buildDayView(data, day, roomId);
  const reminders = view.kind === 'today' ? buildRemindersView(data) : null;
  const setAttended = (row: DayRow, attended: boolean) => data.setAttended(row.appointment.id, attended);
  const filters = [{ id: null, name: 'Усі' }, ...data.rooms.filter((room) => !room.hidden)];
  const hasVisits = view.past.length + view.current.length + view.upcoming.length > 0;

  return (
    <View style={{ flex: 1 }}>
      <DayHeader
        day={day}
        today={today}
        subtitle={subtitleOf(view)}
        past={view.kind === 'past'}
        sync={sync.state}
        isClosed={(item) => isClosedDay(data, item)}
        onSelect={(next) => router.setParams({ date: next })}
      />
      {sync.state.kind !== 'saved' && (
        <View style={{ paddingTop: space.lg, paddingHorizontal: space.lg }}>
          <SyncNotice state={sync.state} onSignIn={() => void signIn()} onReport={sync.sendReport} />
        </View>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingTop: space.lg,
          paddingLeft: space.lg,
        }}
      >
        <Text variant="caption" weight="semibold" color="textMuted">
          Показати:
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup">
          <View style={{ flexDirection: 'row', gap: space.sm, paddingRight: space.lg }}>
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

      {hasVisits ? (
        <ScrollView contentContainerStyle={{ paddingVertical: space.md, paddingHorizontal: space.lg, gap: space.sm }}>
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

          {reminders && reminders.rows.length > 0 && (
            <Button
              label={joinWithDots('Обдзвонити на завтра', reminders.rows.length)}
              variant="secondary"
              onPress={() => router.push('/reminders')}
            />
          )}

          {view.current.map((group) => (
            <TimeGroupCard key={group.startsAt} group={group} now justAdded={data.justAdded} />
          ))}

          {view.minutesToNext !== null && (
            <Text variant="caption" weight="bold" color="textMuted" style={{ paddingLeft: space.xs }}>
              {/* A no-break space keeps the dot of the next part on this line. */}
              ДАЛІ{'\u00A0'}
              <Text variant="caption" weight="semibold" color="textMuted">
                · наступні через {formatDuration(view.minutesToNext)}
              </Text>
            </Text>
          )}

          {view.upcoming.map((item) =>
            item.kind === 'group' ? (
              <TimeGroupCard key={item.group.startsAt} group={item.group} now={false} justAdded={data.justAdded} />
            ) : (
              <BreakRow key={`break-${item.item.room.id}`} item={item.item} />
            ),
          )}
        </ScrollView>
      ) : (
        <EmptyDay day={day} past={view.kind === 'past'} />
      )}

      <MarkSheet row={markRow} onSetAttended={setAttended} onClose={() => setMarkRow(null)} />
    </View>
  );
};

export default DayScreen;
