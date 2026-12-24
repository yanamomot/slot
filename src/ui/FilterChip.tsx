import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Text } from './Text';

export type FilterChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** A required choice of one (the room of a procedure, 9.2): the picked chip shows a check. */
  checkWhenSelected?: boolean;
};

/** One option of a filter row ("Усі", "Ендоскопія"); put the row in a radiogroup. */
export const FilterChip = ({ label, selected, onPress, checkWhenSelected = false }: FilterChipProps) => {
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
        borderColor: selected ? colors.primaryRing : colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {checkWhenSelected && selected && <Check size={size.iconSmall} color={colors.onPrimary} />}
        <Text variant="caption" weight="semibold" color={selected ? 'onPrimary' : 'text'}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
};
