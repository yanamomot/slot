import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import {
  addMonthsToKey,
  formatMonthTitle,
  formatWeekdayShort,
  monthGrid,
  monthKeyOf,
  weekOf,
  type DayKey,
} from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Card } from '@/ui/Card';
import { IconButton } from '@/ui/IconButton';
import { Text } from '@/ui/Text';

import { DayCell } from './DayCell';

export type MonthCalendarProps = {
  selected: DayKey;
  today: DayKey;
  isClosed: (day: DayKey) => boolean;
  /** When booking, days already gone cannot be picked (4.1); the day view opens them (7.4). */
  pastDisabled: boolean;
  onPick: (day: DayKey) => void;
};

/** A month with arrows to the months around it (7.4, 4.1). */
export const MonthCalendar = ({ selected, today, isClosed, pastDisabled, onPick }: MonthCalendarProps) => {
  const { space } = useTheme();
  const [month, setMonth] = useState(monthKeyOf(selected));

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <IconButton
          icon={ChevronLeft}
          variant="muted"
          accessibilityLabel="Попередній місяць"
          onPress={() => setMonth(addMonthsToKey(month, -1))}
        />
        <Text variant="emphasis" weight="bold" style={{ flex: 1, textAlign: 'center' }}>
          {formatMonthTitle(month)}
        </Text>
        <IconButton
          icon={ChevronRight}
          variant="muted"
          accessibilityLabel="Наступний місяць"
          onPress={() => setMonth(addMonthsToKey(month, 1))}
        />
      </View>

      {/* Days sit 8 apart, but each half of the gap belongs to its day's touch area: the columns are
          narrower than 52 on a phone, and seven of 52 do not fit 360. The card's padding gives up the same. */}
      <Card style={{ paddingTop: space.md, paddingBottom: space.sm, paddingHorizontal: space.sm, gap: space.xs }}>
        <View style={{ flexDirection: 'row' }}>
          {weekOf(today).map((day) => (
            <Text
              key={day}
              variant="caption"
              weight="semibold"
              color="textMuted"
              style={{ flex: 1, textAlign: 'center', paddingHorizontal: space.xs }}
            >
              {formatWeekdayShort(day)}
            </Text>
          ))}
        </View>
        <View>
          {monthGrid(month).map((week) => (
            <View key={week.find((day) => day !== null) ?? month} style={{ flexDirection: 'row' }}>
              {week.map((day, index) =>
                day === null ? (
                  <View key={`empty-${index}`} style={{ flex: 1, paddingHorizontal: space.xs }} />
                ) : (
                  <DayCell
                    key={day}
                    day={day}
                    showWeekday={false}
                    inset={space.xs}
                    selected={day === selected}
                    today={day === today}
                    closed={isClosed(day)}
                    past={day < today}
                    disabled={pastDisabled && day < today}
                    onPress={onPick}
                  />
                ),
              )}
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
};
