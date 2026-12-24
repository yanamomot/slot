import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

export type SuggestionCardProps = {
  /** "Найближче вільне", "Зручно — одразу після гастроскопії" */
  label: string;
  /** "Сьогодні об 11:00", "Пн, 21 грудня о 08:00", "11:45" */
  value: string;
  selected: boolean;
  onPress: () => void;
};

/** The time the app offers first on step 3 (2.4, 2.5, 4.3), above the free times. */
export const SuggestionCard = ({ label, value, selected, onPress }: SuggestionCardProps) => {
  const { colors, radius, space } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: colors.primarySoft }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: space.xxs,
        borderColor: colors.primaryRing,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="caption" weight="semibold" color="textMuted">
          {label}
        </Text>
        <Text variant="emphasis" weight="bold">
          {value}
        </Text>
      </View>
      <Text weight="bold" color="primaryText">
        {selected ? 'Вибрано' : 'Вибрати'}
      </Text>
    </Pressable>
  );
};
