import { ChevronLeft } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  onBack: () => void;
};

/** Top of a screen opened from another one: back arrow, title, optional subtitle. */
export const ScreenHeader = ({ title, subtitle, onBack }: ScreenHeaderProps) => {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingTop: insets.top + space.md,
        paddingBottom: space.md,
        paddingHorizontal: space.lg,
        backgroundColor: colors.surface,
        borderBottomWidth: space.hairline,
        borderBottomColor: colors.border,
      }}
    >
      <IconButton icon={ChevronLeft} accessibilityLabel="Назад" onPress={onBack} variant="plain" />
      <View style={{ flex: 1 }}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text variant="caption" color="textMuted">
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
};
