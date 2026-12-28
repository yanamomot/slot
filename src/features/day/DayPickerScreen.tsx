import { View } from 'react-native';

import type { DayKey } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

import { MonthCalendar } from './MonthCalendar';
import { ToastScrollView } from '@/features/undo/ToastScroll';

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
  const router = useGuardedRouter();
  const { space } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Вибрати день" onBack={() => router.back()} />
      <ToastScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <MonthCalendar
          selected={selected}
          today={today}
          isClosed={isClosed}
          pastDisabled={pastDisabled}
          onPick={onPick}
        />
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          {pastDisabled
            ? 'Натисніть на день, щоб вибрати його.\nСірі й закреслені дні вибрати не можна, бо вони минули або закриті.'
            : 'Натисніть на день, щоб відкрити його.\nСірі дні минулі, їх можна лише переглянути. Закреслені дні вихідні.'}
        </Text>
      </ToastScrollView>
      <BottomBar>
        {/* Today is no exception: on a closed day booking and moving cannot open it. */}
        <Button
          label="Повернутись до сьогодні"
          size="large"
          disabled={pastDisabled && isClosed(today)}
          onPress={() => onPick(today)}
        />
      </BottomBar>
    </View>
  );
};
