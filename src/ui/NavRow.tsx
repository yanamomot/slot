import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Text } from './Text';
import { Tappable } from './Tappable';

export type NavRowProps = {
  icon: LucideIcon;
  title: string;
  /** A second line: what is inside ("Вихідний, відпустка, свято") or the current value. */
  detail: string;
  onPress: () => void;
};

/** A row that opens another screen, with a chevron at the end; put several in one Card (9.1). */
export const NavRow = ({ icon: Icon, title, detail, onPress }: NavRowProps) => {
  const { colors, size, space } = useTheme();
  return (
    <Tappable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        minHeight: size.control,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
      }}
    >
      <Icon size={size.iconSmall} color={colors.primaryText} />
      <View style={{ flex: 1 }}>
        <Text weight="bold">{title}</Text>
        <Text variant="caption" color="textMuted">
          {detail}
        </Text>
      </View>
      <ChevronRight size={size.iconSmall} color={colors.textMuted} />
    </Tappable>
  );
};
