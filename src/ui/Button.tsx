import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme';
import type { ColorToken } from '@/theme/tokens';

import { Text } from './Text';

export type ButtonVariant =
  'primary' | 'soft' | 'secondary' | 'outline' | 'muted' | 'danger' | 'dangerSoft' | 'inverse';
export type ButtonSize = 'regular' | 'large';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** regular: 52 high, the buttons inside a card; large: 60, the main action of a screen or sheet. */
  size?: ButtonSize;
  icon?: LucideIcon;
  accessibilityLabel?: string;
  /** Not ready yet (a step with empty fields): white with muted text, and a tap does nothing. */
  disabled?: boolean;
  /** Layout only (flex, margins); the look comes from the variant. */
  style?: StyleProp<ViewStyle>;
};

type Look = { background: ColorToken; text: ColorToken; border: ColorToken | null; weight: 'semibold' | 'bold' };

const LOOKS: Record<ButtonVariant, Look> = {
  primary: { background: 'primary', text: 'onPrimary', border: null, weight: 'bold' },
  soft: { background: 'primarySoft', text: 'primaryText', border: null, weight: 'bold' },
  secondary: { background: 'surface', text: 'primaryText', border: 'border', weight: 'semibold' },
  outline: { background: 'surface', text: 'text', border: 'border', weight: 'semibold' },
  muted: { background: 'surfaceMuted', text: 'text', border: null, weight: 'semibold' },
  danger: { background: 'surface', text: 'dangerText', border: 'border', weight: 'bold' },
  // "Скасувати запис" at the bottom of the visit card (5.1).
  dangerSoft: { background: 'dangerSoft', text: 'dangerText', border: null, weight: 'bold' },
  // On the dark undo toast (5.5).
  inverse: { background: 'inverseSurface', text: 'inverseAccent', border: 'inverseAccent', weight: 'bold' },
};
const DISABLED_LOOK: Look = { background: 'surface', text: 'textMuted', border: null, weight: 'semibold' };

/** Every text button of the app. */
export const Button = ({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  icon: Icon,
  accessibilityLabel,
  disabled = false,
  style,
}: ButtonProps) => {
  const { colors, size: sizes, radius, space } = useTheme();
  const look = disabled ? DISABLED_LOOK : LOOKS[variant];
  const large = size === 'large';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: variant === 'primary' ? colors.primaryRing : colors.primarySoft }}
      style={[
        {
          minHeight: large ? sizes.controlLarge : sizes.control,
          borderRadius: large ? radius.lg : radius.md,
          overflow: 'hidden',
          backgroundColor: colors[look.background],
          borderWidth: look.border ? (large ? space.xxs : space.hairline) : 0,
          borderColor: look.border ? colors[look.border] : undefined,
          paddingHorizontal: space.md,
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm }}>
        {Icon && <Icon size={sizes.iconSmall} color={colors[look.text]} />}
        <Text
          variant={large ? 'emphasis' : 'caption'}
          weight={look.weight}
          color={look.text}
          style={{ textAlign: 'center' }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
};
