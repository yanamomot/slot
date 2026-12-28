import { ArrowRight } from '@/ui/icons';
import { View } from 'react-native';

import { dayKeyOf, formatShortDate, formatTime, formatWeekdayShort } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

import type { Resolution } from './conflicts';

/** "Ср 10:00 → Чт, 17 грудня 08:30": what happens to a visit a settings change moves. `planned`: not saved
 * yet (the list to decide on), so a cancel reads "буде скасовано" and a change of it is announced. */
export const TimeChange = ({
  from,
  action,
  planned = false,
}: {
  from: string;
  action: Resolution['action'];
  planned?: boolean;
}) => {
  const { colors, size, space } = useTheme();
  const day = dayKeyOf(from);
  const oldTime = `${formatWeekdayShort(day)} ${formatTime(from)}`;
  const newTime =
    action.kind === 'move'
      ? `${action.slot.day === day ? formatWeekdayShort(day) : formatShortDate(action.slot.day)} ${action.slot.time}`
      : action.kind === 'cancel'
        ? planned
          ? 'буде скасовано'
          : 'скасовано'
        : action.taken
          ? 'виберіть новий час'
          : 'немає вільного часу';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
      <Text color="textMuted" accessibilityLabel={`Було: ${oldTime}`} style={{ textDecorationLine: 'line-through' }}>
        {oldTime}
      </Text>
      <ArrowRight size={size.iconSmall} color={colors.textMuted} />
      <Text
        weight="bold"
        color={action.kind === 'move' ? 'text' : action.kind === 'cancel' ? 'dangerText' : 'warningText'}
        accessibilityLabel={`Стане: ${newTime}`}
        accessibilityLiveRegion={planned ? 'polite' : 'none'}
      >
        {newTime}
      </Text>
    </View>
  );
};
