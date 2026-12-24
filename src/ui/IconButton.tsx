import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { useTheme } from '@/theme/theme';

export type IconButtonVariant = 'soft' | 'plain' | 'muted';

export type IconButtonProps = {
  icon: LucideIcon;
  /** Read aloud by the screen reader: the button has no visible text. */
  accessibilityLabel: string;
  onPress: () => void;
  /** soft: round teal call button, drawn at 44 so it does not stretch the row of a name;
   * plain: back arrow in a header; muted: grey square (month arrows). */
  variant?: IconButtonVariant;
};

export const IconButton = ({ icon: Icon, accessibilityLabel, onPress, variant = 'soft' }: IconButtonProps) => {
  const { colors, size, radius, minHitArea } = useTheme();
  const round = variant === 'soft';
  const side = round ? size.controlCompact : size.control;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={Math.max(0, (minHitArea - side) / 2)}
      android_ripple={{
        color: colors.primarySoft,
        borderless: variant === 'plain',
      }}
      style={{
        width: side,
        height: side,
        borderRadius: round ? radius.full : radius.md,
        overflow: 'hidden',
        backgroundColor:
          variant === 'soft' ? colors.primarySoft : variant === 'muted' ? colors.surfaceMuted : undefined,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={round ? size.iconSmall : size.icon} color={round ? colors.primaryText : colors.text} />
    </Pressable>
  );
};
