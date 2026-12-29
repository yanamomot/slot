import { View } from 'react-native';

import type { Service } from '@/data/types';
import { formatDuration } from '@/format/date';
import { formatPrice } from '@/format/money';
import { countAddons } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import type { RoomColorKey } from '@/theme/tokens';
import { useStacked } from '@/hooks/useStacked';
import { Text } from '@/ui/Text';
import { Tappable } from '@/ui/Tappable';

export type ServiceRowProps = {
  service: Service;
  color: RoomColorKey;
  /** How many add-ons it offers; shown when there are any. */
  addonCount: number;
  onPress: () => void;
};

/** A procedure in the settings list (9.1): its room colour, length, price and add-ons; opens its editor.
 * When a word would break beside «Змінити» (a large phone font), «Змінити» moves under the text. */
export const ServiceRow = ({ service, color, addonCount, onPress }: ServiceRowProps) => {
  const { colors, roomColors, radius, size, space } = useTheme();
  const detail = joinWithDots(
    formatDuration(service.durationMin),
    formatPrice(service.priceKop),
    ...(addonCount > 0 ? [countAddons(addonCount)] : []),
  );
  const { stacked, onTextLayout } = useStacked(`${service.name}\n${detail}`);
  const edit = (
    <Text variant="caption" weight="semibold" color="primaryText">
      Змінити
    </Text>
  );
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`Змінити: ${service.name}, ${service.hidden ? 'Приховано, ' : ''}${detail}`}
      onPress={onPress}
      style={{
        minHeight: size.control,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.xs,
        paddingHorizontal: space.lg,
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: space.hairline,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          width: size.roomDot,
          height: size.roomDot,
          borderRadius: radius.full,
          backgroundColor: service.hidden ? colors.border : roomColors[color].dot,
        }}
      />
      <View style={{ flex: 1 }}>
        <Text weight="semibold" onTextLayout={onTextLayout}>
          {service.name}
        </Text>
        <Text variant="caption" color="textMuted" onTextLayout={onTextLayout}>
          {service.hidden ? (
            <>
              <Text variant="caption" weight="bold" color="textMuted">
                Приховано
              </Text>
              {/* Starts with the dot that follows the label. */}
              {joinWithDots('', detail)}
            </>
          ) : (
            detail
          )}
        </Text>
        {stacked && edit}
      </View>
      {!stacked && edit}
    </Tappable>
  );
};
