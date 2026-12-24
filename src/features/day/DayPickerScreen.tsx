import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

import { MonthCalendar } from './MonthCalendar';

export type DayPickerScreenProps = {
  selected: DayKey;
  today: DayKey;
  isClosed: (day: DayKey) => boolean;
  /** Booking and moving: days gone cannot be picked (4.1, 5.4); the day view opens them (7.4). */
  pastDisabled: boolean;
  onPick: (day: DayKey) => void;
};

/** "Вибрати день": a month, the hint under it and "Повернутись до сьогодні" (4.1, 5.4, 7.4). */
export const DayPickerScreen = ({ selected, today, isClosed, pastDisabled, onPick }: DayPickerScreenProps) => {
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Вибрати день" onBack={() => router.back()} />
      <View style={{ flex: 1, padding: space.lg, gap: space.lg }}>
        <MonthCalendar
          selected={selected}
          today={today}
          isClosed={isClosed}
          pastDisabled={pastDisabled}
          onPick={onPick}
        />
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          {pastDisabled
            ? 'Натисніть на день — він відкриється.\nСірі й закреслені дні вибрати не можна: вони минули або закриті'
            : 'Натисніть на день — він відкриється.\nСірим — минулі дні (лише перегляд), закреслені — вихідні'}
        </Text>
      </View>
      <View style={{ paddingTop: space.md, paddingHorizontal: space.lg, paddingBottom: insets.bottom + space.xl }}>
        {/* Today is no exception: on a closed day booking and moving cannot open it. */}
        <Button
          label="Повернутись до сьогодні"
          size="large"
          disabled={pastDisabled && isClosed(today)}
          onPress={() => onPick(today)}
        />
      </View>
    </View>
  );
};
