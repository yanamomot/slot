import { Redirect } from 'expo-router';
import { useState } from 'react';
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
  const view = buildRemindersView(data);
  // No room works any more (all hidden or without hours since the button was tapped): back to the day.
  if (!view) return <Redirect href="/" />;
  const { day, rows, confirmed } = view;
  const total = rows.length;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Обдзвонити на завтра"
        subtitle={joinWithDots(formatShortDate(day), countAppointments(total))}
        onBack={() => router.back()}
      />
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
      <ReminderSheet
        row={markRow}
        onSetReminder={(item, reminder) => markReminder({ ...data, offerUndo }, item, reminder)}
        onClose={() => setMarkRow(null)}
      />
    </View>
  );
};

export default RemindersScreen;
