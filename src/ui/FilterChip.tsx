import { Pressable } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Text } from './Text';

export type FilterChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** One option of a filter row ("Усі", "Ендоскопія"); put the row in a radiogroup. */
export const FilterChip = ({ label, selected, onPress }: FilterChipProps) => {
  const { colors, size, radius, space } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: colors.primarySoft }}
      style={{
        minHeight: size.control,
        paddingHorizontal: space.lg,
        borderRadius: radius.full,
        overflow: 'hidden',
        justifyContent: 'center',
        backgroundColor: selected ? colors.primary : colors.surface,
        borderWidth: space.hairline,
        borderColor: selected ? colors.primary : colors.border,
      }}
    >
      <Text variant="caption" weight="semibold" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </Text>
    </Pressable>
  );
};
