import { Lock } from 'lucide-react-native';
import { View } from 'react-native';

import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

import type { BreakItem } from './dayView';

/** "12:30–13:30 Перерва · УЗІ закрите" among the visits of the day. */
export const BreakRow = ({ item }: { item: BreakItem }) => {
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
        {item.start}–{item.end}
      </Text>
      <Text variant="caption" weight="semibold" color="textMuted" style={{ flex: 1 }}>
        {joinWithDots('Перерва', `${item.room.name} закрите`)}
      </Text>
    </View>
  );
};
