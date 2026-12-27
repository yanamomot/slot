import { View } from 'react-native';

import { formatDayMonth, formatDayOfMonth, formatWeekdayShort, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import type { ColorToken } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { Tappable } from '@/ui/Tappable';

export type DayCellState = {
  selected: boolean;
  today: boolean;
  /** No room works: struck out and not tappable. */
  closed: boolean;
  /** Grey in the month calendar; the week strip keeps past days white, as the prototype does. */
  past: boolean;
  /** Not tappable without the closed look: a past day when booking (2.4). Closed days are always disabled. */
  disabled?: boolean;
};

export type DayCellProps = DayCellState & {
  day: DayKey;
  /** The week strip shows the weekday above the number; the month calendar has it in its header. */
  showWeekday: boolean;
  /** Room round the cell that still taps it: half the gap to its neighbours, so the row needs no gap of its
   * own. A hitSlop would not do: Android cuts it off at the parent's edge. */
  inset?: number;
  onPress: (day: DayKey) => void;
};

/** One day of the week strip (2.1) or of the month calendar (7.4). */
export const DayCell = ({
  day,
  showWeekday,
  selected,
  today,
  closed,
  past,
  disabled = false,
  inset = 0,
  onPress,
}: DayCellProps) => {
  const { colors, size, radius, space } = useTheme();

  const look = ((): {
    background: ColorToken;
    text: ColorToken;
    border: ColorToken | null;
    borderWidth: number;
  } => {
    if (closed)
      return {
        background: 'surfaceMuted',
        text: 'textMuted',
        border: 'disabled',
        borderWidth: space.hairline,
      };
    if (selected)
      return {
        background: 'primary',
        text: 'onPrimary',
        border: 'primaryRing',
        borderWidth: space.xxs,
      };
    if (today)
      return {
        background: 'surface',
        text: 'text',
        border: 'primaryRing',
        borderWidth: space.xxs,
      };
    if (past)
      return {
        background: 'surfaceMuted',
        text: 'textMuted',
        border: null,
        borderWidth: 0,
      };
    return {
      background: 'surface',
      text: 'text',
      border: 'border',
      borderWidth: space.hairline,
    };
  })();

  const status = closed ? ' — вихідний' : past ? ' — минув' : '';

  // The border lives on the inner view: Yoga counts a flex item's border in its basis, so a ringed
  // cell would otherwise come out wider than a plain one.
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${formatDayMonth(day)}${status}`}
      accessibilityState={{ selected, disabled: closed || disabled }}
      disabled={closed || disabled}
      onPress={() => onPress(day)}
      style={{ flex: 1, padding: inset, borderRadius: radius.md + inset }}
    >
      <View
        style={{
          // At least this high; a large system font makes the cell taller, and the row with it.
          flexGrow: 1,
          minHeight: showWeekday ? size.dayCell : size.control,
          borderRadius: radius.md,
          backgroundColor: colors[look.background],
          borderWidth: look.borderWidth,
          borderStyle: closed ? 'dashed' : 'solid',
          borderColor: look.border ? colors[look.border] : undefined,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {showWeekday && (
          <Text variant="caption" color={look.text}>
            {formatWeekdayShort(day)}
          </Text>
        )}
        <Text
          variant={showWeekday ? 'emphasis' : 'body'}
          weight={showWeekday || closed ? 'bold' : 'semibold'}
          color={look.text}
          style={{
            fontVariant: ['tabular-nums'],
            textDecorationLine: closed ? 'line-through' : 'none',
          }}
        >
          {formatDayOfMonth(day)}
        </Text>
      </View>
    </Tappable>
  );
};
