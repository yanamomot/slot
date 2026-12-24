import { Check, Plus } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  isClosed: (day: DayKey) => boolean;
  onSelect: (day: DayKey) => void;
};

/** The top of the day screen (2.1): the week strip, the day's title and the way to book on it. */
export const DayHeader = ({ day, today, subtitle, past, isClosed, onSelect }: DayHeaderProps) => {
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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Check size={size.iconSmall} color={colors.primaryText} />
            <Text variant="caption" weight="semibold" color="primaryText">
              Усе збережено
            </Text>
          </View>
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
          <Button
            label="Записати"
            icon={Plus}
            onPress={() => router.push({ pathname: '/book/[day]/patient', params: { day } })}
            style={{ minHeight: size.controlLarge }}
          />
        )}
      </View>
    </View>
  );
};
