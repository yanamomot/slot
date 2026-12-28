import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import { markReminder } from '@/features/reminders/markReminder';
import type { DayRow } from '@/features/day/dayView';
import { ReminderCard } from '@/features/reminders/ReminderCard';
import { ReminderSheet } from '@/features/reminders/ReminderSheet';
import { buildRemindersView } from '@/features/reminders/remindersView';
import { formatShortDate } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ProgressBar } from '@/ui/ProgressBar';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

// "Обдзвонити на завтра" (7.3).
const RemindersScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { offerUndo } = useUndo();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const insets = useSafeAreaInsets();
  const [markRow, setMarkRow] = useState<DayRow | null>(null);
  // Cached by hand: the hooks around it keep the React Compiler from doing it.
  const view = useMemo(() => buildRemindersView(data), [data]);
  // No room works any more (all hidden or without hours since the button was tapped): back to the day.
  if (!view) return <Redirect href="/" />;
  const { day, rows, confirmed } = view;
  const total = rows.length;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Обдзвонити на завтра"
        subtitle={total === 0 ? formatShortDate(day) : joinWithDots(formatShortDate(day), countAppointments(total))}
        onBack={() => router.back()}
      />
      {total === 0 ? (
        // The last visit of the list was moved or cancelled from it: say so, with a way back.
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.lg,
            padding: space.xl,
            paddingBottom: insets.bottom + space.xl + toastSpace,
          }}
        >
          <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
            Дзвонити вже нікому
          </Text>
          <Button label="До календаря" size="large" onPress={() => router.back()} />
        </ScrollView>
      ) : (
        <>
          <View style={{ paddingTop: space.md, paddingHorizontal: space.lg, gap: space.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="caption" weight="bold">
                Підтвердили {confirmed} з {total}
              </Text>
              <Text variant="caption" weight="semibold" color="textMuted">
                ще {total - confirmed}
              </Text>
            </View>
            <ProgressBar done={confirmed} total={total} accessibilityLabel="Підтвердили" />
          </View>
          <ScrollView
            contentContainerStyle={{
              paddingTop: space.md,
              paddingHorizontal: space.lg,
              paddingBottom: insets.bottom + space.xl + toastSpace,
              gap: space.sm,
            }}
          >
            {rows.map((row) => (
              <ReminderCard
                key={row.appointment.id}
                row={row}
                onSetReminder={(item, reminder) => markReminder({ ...data, offerUndo }, item, reminder)}
                onChangeMark={setMarkRow}
              />
            ))}
          </ScrollView>
        </>
      )}
      <ReminderSheet
        row={markRow}
        onSetReminder={(item, reminder) => markReminder({ ...data, offerUndo }, item, reminder)}
        onClose={() => setMarkRow(null)}
      />
    </View>
  );
};

export default RemindersScreen;
