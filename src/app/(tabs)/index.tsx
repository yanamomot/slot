import { router, useLocalSearchParams } from 'expo-router';
import { Calendar, Check, ChevronDown, ChevronUp, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { BreakRow } from '@/features/day/BreakRow';
import { MarkSheet } from '@/features/day/MarkSheet';
import { PastVisitCard } from '@/features/day/PastVisitCard';
import { TimeGroupCard } from '@/features/day/TimeGroupCard';
import { WeekStrip } from '@/features/day/WeekStrip';
import { buildDayView, isClosedDay, type DayRow, type DayView } from '@/features/day/dayView';
import { buildRemindersView } from '@/features/reminders/remindersView';
import {
  dayKeyOf,
  formatDayAccusative,
  formatDayTitle,
  formatDuration,
  isDayKey,
  type DayKey,
} from '@/format/date';
import { countAppointments } from '@/format/plural';
import { joinWithDots } from '@/format/text';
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
  const data = useData();
  const { colors, size, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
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
      <View
        style={{
          backgroundColor: colors.surface,
          paddingTop: insets.top + space.md,
          paddingHorizontal: space.md,
          paddingBottom: space.md,
          gap: space.md,
          borderBottomWidth: space.xxs,
          borderBottomColor: colors.border,
        }}
      >
        <WeekStrip
          day={day}
          today={today}
          isClosed={(item) => isClosedDay(data, item)}
          pastDisabled={false}
          onSelect={(next) => router.setParams({ date: next })}
          onOpenCalendar={() => router.push({ pathname: '/pick-day', params: { date: day } })}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.xs }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="emphasis" weight="bold" accessibilityRole="header">
              {formatDayTitle(day)}
            </Text>
            <Text variant="caption" color="textMuted">
              {subtitleOf(view)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Check size={size.iconSmall} color={colors.primaryText} />
              <Text variant="caption" weight="semibold" color="primaryText">
                Усе збережено
              </Text>
            </View>
          </View>
          {view.kind === 'past' ? (
            <View
              style={{
                minHeight: size.control,
                paddingHorizontal: space.md,
                borderRadius: radius.md,
                backgroundColor: colors.surfaceMuted,
                justifyContent: 'center',
              }}
            >
              <Text variant="caption" weight="semibold" color="textMuted">
                Перегляд
              </Text>
            </View>
          ) : (
            // Opens step 1 of a new visit on this day; the booking steps come in the next part of stage 3.
            <Button label="Записати" icon={Plus} onPress={() => router.push({ pathname: '/book/[day]/patient', params: { day } })} style={{ minHeight: size.controlLarge }} />
          )}
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.lg, paddingLeft: space.lg }}>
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
        <ScrollView
          contentContainerStyle={{ paddingVertical: space.md, paddingHorizontal: space.lg, gap: space.sm }}
        >
          {view.kind === 'today' && view.past.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: pastOpen }}
              onPress={() => setPastOpen((open) => !open)}
              android_ripple={{ color: colors.primarySoft }}
              style={{
                minHeight: size.control,
                borderRadius: radius.md,
                overflow: 'hidden',
                backgroundColor: colors.surfaceMuted,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                paddingHorizontal: space.md,
              }}
            >
              <Text weight="semibold" color="textMuted" style={{ flex: 1 }}>
                {joinWithDots('Уже минули сьогодні', view.past.length)}
              </Text>
              {pastOpen && (
                <Text variant="caption" color="textMuted">
                  сховати
                </Text>
              )}
              {pastOpen ? (
                <ChevronUp size={size.iconSmall} color={colors.textMuted} />
              ) : (
                <ChevronDown size={size.iconSmall} color={colors.textMuted} />
              )}
            </Pressable>
          )}

          {(view.kind === 'past' || pastOpen) &&
            view.past.map((row) => (
              <PastVisitCard key={row.appointment.id} row={row} onChangeMark={setMarkRow} onSetAttended={setAttended} />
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
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
          <View
            style={{
              width: size.controlLarge,
              height: size.controlLarge,
              borderRadius: radius.full,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Calendar size={size.icon} color={colors.primaryText} />
          </View>
          <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
            На цей день записів немає
          </Text>
          {view.kind !== 'past' && (
            <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
              Можна записати когось на {formatDayAccusative(day)}
            </Text>
          )}
        </View>
      )}

      <MarkSheet row={markRow} onSetAttended={setAttended} onClose={() => setMarkRow(null)} />
    </View>
  );
};

export default DayScreen;
