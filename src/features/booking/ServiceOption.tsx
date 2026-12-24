import { Check } from 'lucide-react-native';
import { Pressable, View, type TextLayoutEvent } from 'react-native';

import { SERVICE_NAME_MAX_LINES } from '@/config';
import type { Service } from '@/data/types';
import { formatMinutes } from '@/format/date';
import { formatPrice } from '@/format/money';
import { NBSP } from '@/format/text';
import { useTheme } from '@/theme/theme';
import type { RoomColorKey } from '@/theme/tokens';
import { hasBrokenWord } from '@/ui/brokenWord';
import { Text } from '@/ui/Text';

export type ServiceOptionProps = {
  service: Service;
  color: RoomColorKey;
  selected: boolean;
  /** One of a single choice (a move, 5.2) rather than one of several. */
  single?: boolean;
  /** The procedure the visit has now: marked "зараз" (5.2). */
  current?: boolean;
  onPress: () => void;
  /** Called when the card is too narrow for its text, so the grid can go to one column. */
  onCramped: () => void;
};

/** One procedure on step 2 (2.3): name, length and price; selected, it takes its room's colour. */
export const ServiceOption = ({
  service,
  color,
  selected,
  single = false,
  current = false,
  onPress,
  onCramped,
}: ServiceOptionProps) => {
  const { colors, roomColors, size, radius, space } = useTheme();
  const room = roomColors[color];
  const mark = size.iconSmall + space.xs;
  // Too narrow: the name breaks inside a word or takes too many lines.
  const onNameLayout = (event: TextLayoutEvent) => {
    if (hasBrokenWord(event) || event.nativeEvent.lines.length > SERVICE_NAME_MAX_LINES) onCramped();
  };

  return (
    <Pressable
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityState={single ? { selected } : { checked: selected }}
      onPress={onPress}
      android_ripple={{ color: colors.primarySoft }}
      style={{
        flexGrow: 1,
        minHeight: size.controlLarge + size.icon,
        justifyContent: 'space-between',
        gap: space.sm,
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: selected ? room.chipBg : colors.surface,
        borderWidth: selected ? space.xxs : space.hairline,
        borderColor: selected ? room.dot : colors.border,
      }}
    >
      {current && (
        <Text variant="caption" weight="bold" color="primaryText">
          зараз
        </Text>
      )}
      <Text weight="semibold" onTextLayout={onNameLayout}>
        {service.name}
      </Text>
      {/* The mark sits on the price line, so the name has the whole width of the card (2.3 at 2 columns). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Text variant="caption" color="textMuted" style={{ flex: 1 }}>
          {formatMinutes(service.durationMin)}
          {`${NBSP}· `}
          <Text variant="caption" weight="bold">
            {formatPrice(service.priceKop)}
          </Text>
        </Text>
        <View
          style={{
            width: mark,
            height: mark,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: selected ? room.dot : undefined,
            borderWidth: selected ? 0 : space.xxs,
            borderColor: colors.border,
          }}
        >
          {selected && <Check size={size.iconSmall - space.xs} color={colors.surface} strokeWidth={size.strokeBold} />}
        </View>
      </View>
    </Pressable>
  );
};
