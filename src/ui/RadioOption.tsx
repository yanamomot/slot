import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Text } from './Text';

export type RadioOptionProps = {
  label: string;
  /** A second line under the label ("Ввести нове ім’я"). */
  hint?: string;
  selected: boolean;
  onPress: () => void;
};

/** One answer of a single choice in a list ("Кого записуємо?"); put the options in a radiogroup. */
export const RadioOption = ({ label, hint, selected, onPress }: RadioOptionProps) => {
  const { colors, size, radius, space } = useTheme();
  const mark = size.iconSmall + space.xs;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: colors.primarySoft }}
      style={{
        minHeight: size.control,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.sm,
        paddingHorizontal: space.lg,
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: selected ? space.xxs : space.hairline,
        borderColor: selected ? colors.primaryRing : colors.border,
      }}
    >
      <View
        style={{
          width: mark,
          height: mark,
          borderRadius: radius.full,
          borderWidth: selected ? space.xs + space.xxs : space.xxs,
          borderColor: selected ? colors.primary : colors.borderInput,
          backgroundColor: colors.surface,
        }}
      />
      <View style={{ flex: 1 }}>
        <Text weight="semibold">{label}</Text>
        {hint !== undefined && (
          <Text variant="caption" color="textMuted">
            {hint}
          </Text>
        )}
      </View>
    </Pressable>
  );
};
