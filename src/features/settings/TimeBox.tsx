import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';
import { Tappable } from '@/ui/Tappable';

export type TimeBoxProps = {
  time: string;
  /** "Пн з", "Пн до": what TalkBack reads before the time (the prototype labels). */
  accessibilityLabel: string;
  /** The end is not after the start: a red border until it is fixed. */
  invalid?: boolean;
  onPress: () => void;
};

/** A time of the working hours, a break or a closure (10.2, 11.1); a tap opens its wheels. */
export const TimeBox = ({ time, accessibilityLabel, invalid = false, onPress }: TimeBoxProps) => {
  const { colors, size, radius, space } = useTheme();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel}: ${time}${invalid ? ', неправильний час' : ''}`}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: size.control,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: invalid ? space.xxs : space.hairline,
        borderColor: invalid ? colors.dangerText : colors.borderInput,
      }}
    >
      <Text variant="emphasis" weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
        {time}
      </Text>
    </Tappable>
  );
};
