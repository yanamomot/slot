import { Pressable, View } from 'react-native';

import { formatShortDate, formatTime } from '@/format/date';
import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { RoomChip } from '@/ui/RoomChip';
import { Text } from '@/ui/Text';

import type { PersonRecord } from './person';

export type PersonRecordRowProps = {
  record: PersonRecord;
  onOpen: (record: PersonRecord) => void;
};

/** One visit in "Записи цієї людини": a past one is grey and opens its day, one to come opens its card. */
export const PersonRecordRow = ({ record, onOpen }: PersonRecordRowProps) => {
  const { colors, size, space } = useTheme();
  const { appointment, service, room, day, past, label } = record;
  const tone = past ? 'textMuted' : 'text';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(record)}
      android_ripple={{ color: colors.primarySoft }}
      style={{
        minHeight: size.control,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.sm,
        borderTopWidth: space.hairline,
        borderTopColor: colors.surfaceMuted,
      }}
    >
      <View style={{ flex: 1, gap: space.xs, alignItems: 'flex-start' }}>
        <Text weight="bold" color={tone}>
          {joinWithDots(formatShortDate(day), formatTime(appointment.startsAt))}
        </Text>
        <RoomChip label={service.name} color={room.color} />
        {label !== null && (
          <Text variant="caption" weight="semibold" color="textMuted">
            {label}
          </Text>
        )}
      </View>
      <Text variant="caption" weight="bold" color="primaryText">
        Відкрити ›
      </Text>
    </Pressable>
  );
};
