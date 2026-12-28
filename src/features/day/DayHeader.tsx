import { Plus } from '@/ui/icons';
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
  /** A day gone by: no booking on it, so "Записати" is not there and a line says why. */
  past: boolean;
  /** "+ Записати" is grey because no service can be booked: a line says so, and a button under it opens
   * the services. False when it is not, or the screen says it elsewhere. */
  noServices: boolean;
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
  noServices,
  sync,
  isClosed,
  onSelect,
  canBook,
  bookRef,
}: DayHeaderProps) => {
  const router = useGuardedRouter();
  const { colors, size, space } = useTheme();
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
          {past && (
            <Text variant="caption" weight="semibold" color="textMuted">
              Записати на минулий день не можна. Виберіть сьогодні або пізніший день.
            </Text>
          )}
          <SyncLine state={sync} />
        </View>
        {!past && (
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
      {noServices && (
        // Lines of their own under the button: beside it, a large phone font would stretch the note over
        // many lines of the header, which does not scroll.
        <>
          <Text variant="caption" weight="semibold" color="textMuted" accessibilityLiveRegion="polite">
            Немає послуг для запису
          </Text>
          <Button label="Відкрити налаштування" variant="soft" onPress={() => router.push('/clinic/services')} />
        </>
      )}
    </View>
  );
};
