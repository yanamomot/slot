import { ArrowRight } from 'lucide-react-native';
import { View } from 'react-native';

import { dayKeyOf, formatShortDate, formatTime, formatWeekdayShort } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

import type { Resolution } from './conflicts';

/** "Ср 10:00 → Чт, 17 грудня 08:30": what happens to a visit a settings change moves. */
export const TimeChange = ({ from, action }: { from: string; action: Resolution['action'] }) => {
  const { colors, size, space } = useTheme();
  const day = dayKeyOf(from);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
      <Text color="textMuted" style={{ textDecorationLine: 'line-through' }}>
        {formatWeekdayShort(day)} {formatTime(from)}
      </Text>
      <ArrowRight size={size.iconSmall} color={colors.textMuted} />
      {action.kind === 'move' ? (
        <Text weight="bold">
          {action.slot.day === day ? formatWeekdayShort(day) : formatShortDate(action.slot.day)} {action.slot.time}
        </Text>
      ) : (
        <Text weight="bold" color={action.kind === 'cancel' ? 'dangerText' : 'warningText'}>
          {action.kind === 'cancel' ? 'скасовано' : 'немає вільного часу'}
        </Text>
      )}
    </View>
  );
};
