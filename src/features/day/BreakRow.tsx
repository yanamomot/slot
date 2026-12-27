import { Lock } from 'lucide-react-native';
import { View } from 'react-native';

import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

import type { BreakItem, ClosureItem } from './dayView';

/** A time no one is booked into, among the visits of the day. */
const LockedRow = ({ time, label }: { time: string; label: string }) => {
  const { colors, size, radius, space } = useTheme();
  return (
    <View
      style={{
        minHeight: size.control,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceMuted,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
      }}
    >
      <Lock size={size.iconSmall} color={colors.textMuted} />
      <Text weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
        {time}
      </Text>
      <Text variant="caption" weight="semibold" color="textMuted" style={{ flex: 1 }}>
        {label}
      </Text>
    </View>
  );
};

/** "12:30–13:30 Перерва · УЗІ закрите". */
export const BreakRow = ({ item }: { item: BreakItem }) => (
  <LockedRow time={`${item.start}–${item.end}`} label={joinWithDots('Перерва', `${item.room.name} закрите`)} />
);

/** "14:00–16:00 Закрито · УЗІ", "Увесь день Закрито · усі кабінети". */
export const ClosureRow = ({ item }: { item: ClosureItem }) => (
  <LockedRow
    time={item.span ? `${item.span.start}–${item.span.end}` : 'Увесь день'}
    label={joinWithDots('Закрито', item.room?.name ?? 'усі кабінети')}
  />
);
