import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';
import type { RoomColorKey } from '@/theme/tokens';

import { Text } from './Text';

export type RoomChipProps = {
  label: string;
  color: RoomColorKey;
  /** Read with the label where the colour alone tells the room (the day list). */
  roomName?: string;
};

/** A procedure in the colour of its room: "Гастроскопія · 30 хв". A long name wraps by words,
 * never cut; once it wraps the pill becomes a rounded block, which reads better on two lines. */
export const RoomChip = ({ label, color, roomName }: RoomChipProps) => {
  const { roomColors, radius, space } = useTheme();
  const [wrapped, setWrapped] = useState(false);
  const { chipBg, chipText } = roomColors[color];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        maxWidth: '100%',
        backgroundColor: chipBg,
        borderRadius: wrapped ? radius.md : radius.full,
        paddingHorizontal: space.sm,
        paddingVertical: space.xxs,
      }}
    >
      <Text
        variant="caption"
        weight="semibold"
        style={{ color: chipText }}
        accessibilityLabel={roomName === undefined ? undefined : `${label}, ${roomName}`}
        onTextLayout={(event) => setWrapped(event.nativeEvent.lines.length > 1)}
      >
        {label}
      </Text>
    </View>
  );
};
