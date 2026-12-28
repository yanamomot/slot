import { Plus } from '@/ui/icons';
import { useState, type RefObject } from 'react';
import { View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SyncLine } from '@/features/sync/SyncNotice';
import type { SyncState } from '@/features/sync/syncView';
import { formatDayTitle, type DayKey } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { hasBrokenWord } from '@/ui/brokenWord';
import { Text } from '@/ui/Text';

import { WeekStrip } from './WeekStrip';

export type DayHeaderProps = {
  day: DayKey;
  today: DayKey;
  /** "Сьогодні · 9 записів" */
  subtitle: string;
  /** A day gone by: no booking on it, so "Записати" is not there (`BookingNote` says why). */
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
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();
  const title = formatDayTitle(day);
  // A long day ("Понеділок") at a large font would break inside the word beside "Записати": the button
  // then goes under the title. Remembered per title, so the row does not flip back once it has stacked.
  const [stackedTitle, setStackedTitle] = useState<string | null>(null);
  const stacked = stackedTitle === title;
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
      <View
        style={[
          { gap: space.sm, paddingTop: space.xs },
          stacked ? { alignItems: 'flex-start' } : { flexDirection: 'row', alignItems: 'center' },
        ]}
      >
        <View style={stacked ? undefined : { flex: 1, minWidth: 0 }}>
          <Text
            variant="emphasis"
            weight="bold"
            accessibilityRole="header"
            onTextLayout={(event) => !stacked && hasBrokenWord(event) && setStackedTitle(title)}
          >
            {title}
          </Text>
          <Text variant="caption" color="textMuted">
            {subtitle}
          </Text>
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
    </View>
  );
};
