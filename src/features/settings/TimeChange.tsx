import { ArrowRight } from '@/ui/icons';
import { AccessibilityInfo, View } from 'react-native';

import { dayKeyOf, formatShortDate, formatTime, formatWeekdayShort } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

import type { Resolution } from './conflicts';

/** What a visit a settings change moves becomes: "Чт, 17 грудня 08:30", "буде скасовано". `planned`: not
 * saved yet, so a cancel reads "буде скасовано". */
export const newTimeText = (from: string, action: Resolution['action'], planned: boolean): string => {
  const day = dayKeyOf(from);
  return action.kind === 'move'
    ? `${action.slot.day === day ? formatWeekdayShort(day) : formatShortDate(action.slot.day)} ${action.slot.time}`
    : action.kind === 'cancel'
      ? planned
        ? 'буде скасовано'
        : 'скасовано'
      : action.stale || action.added
        ? 'виберіть новий час'
        : 'немає вільного часу';
};

/** What TalkBack says when she changes what happens to a visit on the list: the cards are recycled as the
 * list scrolls, so a live region in them would speak of other visits. */
export const announceNewTime = (from: string, action: Resolution['action']) =>
  AccessibilityInfo.announceForAccessibility(`Стане: ${newTimeText(from, action, true)}`);

/** "Ср 10:00 → Чт, 17 грудня 08:30": what happens to a visit a settings change moves. `planned`: not saved
 * yet (the list to decide on), so a cancel reads "буде скасовано". */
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
  const newTime = newTimeText(from, action, planned);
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
      >
        {newTime}
      </Text>
    </View>
  );
};
