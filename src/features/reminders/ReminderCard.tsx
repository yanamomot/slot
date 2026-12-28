import { Phone } from '@/ui/icons';
import { View } from 'react-native';

import { dial } from '@/features/calls/dial';
import type { DayRow } from '@/features/day/dayView';
import { MarkPill } from '@/features/day/MarkPill';
import type { ReminderMark } from '@/data/types';
import { serviceLabel } from '@/format/addons';
import { formatTime } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { Text } from '@/ui/Text';

export type ReminderCardProps = {
  row: DayRow;
  onSetReminder: (row: DayRow, reminder: ReminderMark) => void;
  /** Opens the choice of another mark for a visit already marked. */
  onChangeMark: (row: DayRow) => void;
};

/** One visit of tomorrow in the reminder calls (7.3). */
export const ReminderCard = ({ row, onSetReminder, onChangeMark }: ReminderCardProps) => {
  const router = useGuardedRouter();
  const { space } = useTheme();
  const { appointment, patient, service, room } = row;
  const { reminder } = appointment;

  return (
    <Card
      style={{
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        gap: space.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Text variant="emphasis" weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
          {formatTime(appointment.startsAt)}
        </Text>
        {/* The action sits beside the name, so the chip below gets the full width. */}
        <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
          <NameRow
            name={patient.name}
            // The card holds «Скасувати запис», for a patient who says on the phone they will not come.
            onOpen={() => router.push({ pathname: '/visit/[id]', params: { id: appointment.id, from: 'reminders' } })}
            action={
              // Step 1 of the move straight away; "Назад" from it returns to this list.
              <Button
                label="Перенести ›"
                accessibilityLabel={`Перенести: ${patient.name}`}
                variant="soft"
                onPress={() =>
                  router.push({
                    pathname: '/visit/[id]/service',
                    params: { id: appointment.id, from: 'reminders' },
                  })
                }
              />
            }
          />
          <RoomChip label={serviceLabel(service.name, appointment.addons)} color={room.color} />
          {reminder !== null && (
            // As small as its label, not a bar across the column.
            <View style={{ alignItems: 'flex-start' }}>
              {reminder === 'confirmed' ? (
                <MarkPill
                  label="Підтвердив"
                  tone="good"
                  accessibilityLabel={`Змінити позначку: ${patient.name}, підтвердив`}
                  onPress={() => onChangeMark(row)}
                />
              ) : (
                <MarkPill
                  label="Не взяв слухавку"
                  tone="warning"
                  accessibilityLabel={`Змінити позначку: ${patient.name}, не взяв слухавку`}
                  onPress={() => onChangeMark(row)}
                />
              )}
            </View>
          )}
        </View>
      </View>

      {reminder === 'no_answer' && (
        <ButtonRow>
          <Button
            label="Передзвонити"
            accessibilityLabel={`Передзвонити: ${patient.name}`}
            icon={Phone}
            onPress={() => dial(patient.phoneE164)}
          />
          <Button
            label="Так, підтвердив"
            accessibilityLabel={`Так, підтвердив: ${patient.name}`}
            variant="outline"
            onPress={() => onSetReminder(row, 'confirmed')}
          />
        </ButtonRow>
      )}

      {reminder === null && (
        <>
          <Button
            label="Подзвонити"
            accessibilityLabel={`Подзвонити: ${patient.name}`}
            icon={Phone}
            onPress={() => dial(patient.phoneE164)}
          />
          <ButtonRow>
            <Button
              label="Так, підтвердив"
              accessibilityLabel={`Так, підтвердив: ${patient.name}`}
              variant="outline"
              onPress={() => onSetReminder(row, 'confirmed')}
            />
            <Button
              label="Не взяв слухавку"
              accessibilityLabel={`Не взяв слухавку: ${patient.name}`}
              variant="outline"
              onPress={() => onSetReminder(row, 'no_answer')}
            />
          </ButtonRow>
        </>
      )}
    </Card>
  );
};
