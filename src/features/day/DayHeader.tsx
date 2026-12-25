import { Plus } from 'lucide-react-native';
import type { RefObject } from 'react';
import { View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SyncLine } from '@/features/sync/SyncNotice';
import type { SyncState } from '@/features/sync/syncView';
import { formatDayTitle, type DayKey } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import { WeekStrip } from './WeekStrip';

export type DayHeaderProps = {
  day: DayKey;
  today: DayKey;
  /** "Сьогодні · 9 записів" */
  subtitle: string;
  /** A day gone by: only looked at, so "Перегляд" stands where "Записати" is. */
  past: boolean;
  /** What the cloud has of the records: the line under the subtitle (13.5–13.8). */
  sync: SyncState;
  isClosed: (day: DayKey) => boolean;
  onSelect: (day: DayKey) => void;
  /** False while there is no procedure to book (13.1): "+ Записати" is grey and does nothing. */
  canBook: boolean;
  /** Where the one-time hint on the day points (14.1). */
  bookRef: RefObject<ViewInstance | null>;
};

/** The top of the day screen (2.1): the week strip, the day's title and the way to book on it. */
export const DayHeader = ({
  day,
  today,
  subtitle,
  past,
  sync,
  isClosed,
  onSelect,
  canBook,
  bookRef,
}: DayHeaderProps) => {
  const router = useGuardedRouter();
  const { colors, size, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  return (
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
        isClosed={isClosed}
        pastDisabled={false}
        onSelect={onSelect}
        onOpenCalendar={() => router.push({ pathname: '/pick-day', params: { date: day } })}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.xs }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="emphasis" weight="bold" accessibilityRole="header">
            {formatDayTitle(day)}
          </Text>
          <Text variant="caption" color="textMuted">
            {subtitle}
          </Text>
          <SyncLine state={sync} />
        </View>
        {past ? (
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
          // Opens step 1 of a new visit on this day.
          <View ref={bookRef} collapsable={false}>
            <Button
              label="Записати"
              icon={Plus}
              disabled={!canBook}
              disabledOn="surface"
              onPress={() => router.push({ pathname: '/book/[day]/patient', params: { day } })}
              style={{ minHeight: size.controlLarge }}
            />
          </View>
        )}
      </View>
    </View>
  );
};
