import { Check, Phone } from 'lucide-react-native';
import { View } from 'react-native';

import { dial } from '@/features/calls/dial';
import { serviceLabel } from '@/format/addons';
import { formatTime, type DayKey } from '@/format/date';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { Text } from '@/ui/Text';

import type { DayRow } from './dayView';
import { Tappable } from '@/ui/Tappable';

export type PastVisitCardProps = {
  row: DayRow;
  /** The day "Записати знову" books from. */
  today: DayKey;
  /** Opens the question "… прийшов?" for a visit that is already marked. */
  onChangeMark: (row: DayRow) => void;
  onSetAttended: (row: DayRow, attended: boolean) => void;
};

/** A visit that is over: came, did not come, or not marked yet (7.1, 7.6). */
export const PastVisitCard = ({ row, today, onChangeMark, onSetAttended }: PastVisitCardProps) => {
  const router = useGuardedRouter();
  const { colors, size, radius, space } = useTheme();
  const { appointment, patient, service, room } = row;
  const attended = appointment.attended;

  return (
    <Card
      style={{
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        gap: space.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Text variant="emphasis" weight="bold" color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
          {formatTime(appointment.startsAt)}
        </Text>
        {/* The action sits beside the name, so the chip below gets the full width. */}
        <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
          <NameRow
            name={patient.name}
            onOpen={() => router.push({ pathname: '/visit/[id]', params: { id: appointment.id } })}
            action={
              attended !== null && (
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel={`Змінити позначку: ${patient.name}, ${attended ? 'прийшов' : 'не прийшов'}`}
                  onPress={() => onChangeMark(row)}
                  style={{
                    minHeight: size.control,
                    paddingHorizontal: space.md,
                    borderRadius: radius.md,
                    overflow: 'hidden',
                    backgroundColor: attended ? colors.primarySoft : colors.dangerSoft,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.xs,
                  }}
                >
                  {attended && <Check size={size.iconSmall} color={colors.primaryText} />}
                  <Text variant="caption" weight="bold" color={attended ? 'primaryText' : 'dangerText'}>
                    {attended ? 'Прийшов ▾' : 'Не прийшов ▾'}
                  </Text>
                </Tappable>
              )
            }
          />
          <RoomChip label={serviceLabel(service.name, appointment.addons)} color={room.color} roomName={room.name} />
        </View>
      </View>

      {attended === false && (
        <ButtonRow>
          <Button
            label="Подзвонити"
            accessibilityLabel={`Подзвонити: ${patient.name}`}
            icon={Phone}
            variant="soft"
            onPress={() => dial(patient.phoneE164)}
          />
          {/* Step 1 with this patient and the procedure missed, from today: a booking is never in the past. */}
          <Button
            label="Записати знову"
            accessibilityLabel={`Записати знову: ${patient.name}`}
            onPress={() =>
              router.push({ pathname: '/book/[day]/patient', params: { day: today, again: appointment.id } })
            }
          />
        </ButtonRow>
      )}

      {attended === null && (
        <ButtonRow>
          <Button
            label="Прийшов"
            accessibilityLabel={`Прийшов: ${patient.name}`}
            onPress={() => onSetAttended(row, true)}
          />
          <Button
            label="Не прийшов"
            accessibilityLabel={`Не прийшов: ${patient.name}`}
            variant="outline"
            onPress={() => onSetAttended(row, false)}
          />
        </ButtonRow>
      )}
    </Card>
  );
};
