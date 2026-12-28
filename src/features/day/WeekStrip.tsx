import { Calendar } from '@/ui/icons';
import { View } from 'react-native';

import { formatWeekRange, weekOf, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import { DayCell } from './DayCell';

export type WeekStripProps = {
  /** The selected day; the strip shows its week. */
  day: DayKey;
  today: DayKey;
  isClosed: (day: DayKey) => boolean;
  /** When booking, days already gone are grey and cannot be picked. */
  pastDisabled: boolean;
  onSelect: (day: DayKey) => void;
  onOpenCalendar: () => void;
};

/** "14 – 20 грудня", the "Вибрати день" button (it opens the month) and the seven days of the week (2.1, 2.4). */
export const WeekStrip = ({ day, today, isClosed, pastDisabled, onSelect, onOpenCalendar }: WeekStripProps) => {
  const { space } = useTheme();
  const week = weekOf(day);

  return (
    <View style={{ gap: space.md }}>
      {/* The button goes under the dates when both do not fit in one line (a large phone font): the dates
          never shrink beside it, so their words never break, and wrap only between words on a line alone. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
        <Text weight="bold" style={{ flexGrow: 1, flexShrink: 0, maxWidth: '100%', paddingLeft: space.xs }}>
          {formatWeekRange(week)}
        </Text>
        <Button label="Вибрати день" icon={Calendar} variant="secondary" onPress={onOpenCalendar} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {week.map((item) => {
          const gone = pastDisabled && item < today;
          return (
            <DayCell
              key={item}
              day={item}
              showWeekday
              selected={item === day}
              today={item === today}
              closed={isClosed(item)}
              past={gone}
              disabled={gone}
              onPress={onSelect}
            />
          );
        })}
      </View>
    </View>
  );
};
