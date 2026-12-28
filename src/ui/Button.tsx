import type { LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme';
import { spokenText } from '@/format/text';
import type { ColorToken } from '@/theme/tokens';

import { Text } from './Text';
import { Tappable } from './Tappable';

export type ButtonVariant =
  | 'primary'
  | 'picked'
  | 'soft'
  | 'secondary'
  | 'outline'
  | 'primaryOutline'
  | 'muted'
  | 'danger'
  | 'dangerOutline'
  | 'dangerSoft'
  | 'inverse'
  | 'onInverse'
  | 'dashed';
export type ButtonSize = 'regular' | 'large';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** regular: 52 high, the buttons inside a card; large: 60, the main action of a screen or sheet. */
  size?: ButtonSize;
  icon?: LucideIcon;
  accessibilityLabel?: string;
  /** Given for one of a few options: TalkBack reads the button as a radio, checked or not. */
  checked?: boolean;
  /** Not ready yet (a step with empty fields): muted text, and a tap does nothing. */
  disabled?: boolean;
  /** What a disabled button stands on: white on the grey page (a step's main button), grey on a white
   * header ("+ Записати" with no procedures yet, 13.1). */
  disabledOn?: 'bg' | 'surface';
  /** Layout only (flex, margins); the look comes from the variant. */
  style?: StyleProp<ViewStyle>;
};

type Look = {
  background: ColorToken;
  text: ColorToken;
  border: ColorToken | null;
  weight: 'semibold' | 'bold';
  dashed?: true;
};

const LOOKS: Record<ButtonVariant, Look> = {
  primary: { background: 'primary', text: 'onPrimary', border: null, weight: 'bold' },
  // The picked one of a few options, with a ring that shows in the dark theme: "Тема" (12.1, 15.9).
  picked: { background: 'primary', text: 'onPrimary', border: 'primaryRing', weight: 'bold' },
  soft: { background: 'primarySoft', text: 'primaryText', border: null, weight: 'bold' },
  secondary: { background: 'surface', text: 'primaryText', border: 'border', weight: 'semibold' },
  outline: { background: 'surface', text: 'text', border: 'border', weight: 'semibold' },
  // A second action that still changes something: "Перенести" (5.1), "Увійти через Google" (1.1), "І для записаних" (9.4).
  primaryOutline: { background: 'surface', text: 'primaryText', border: 'primaryRing', weight: 'bold' },
  muted: { background: 'surfaceMuted', text: 'text', border: null, weight: 'semibold' },
  // The confirm of a sharp action in a sheet: "Так, скасувати" (6.1), "Так, приховати", "Так, вийти".
  danger: { background: 'danger', text: 'onPrimary', border: null, weight: 'bold' },
  // A negative answer that is not the main one: "Не прийшов" in "Пацієнт прийшов?" (7.7).
  dangerOutline: { background: 'surface', text: 'dangerText', border: 'border', weight: 'bold' },
  // "Скасувати запис" at the bottom of the visit card (5.1).
  dangerSoft: { background: 'dangerSoft', text: 'dangerText', border: null, weight: 'bold' },
  // On the dark undo toast (5.5).
  inverse: { background: 'inverseSurface', text: 'inverseAccent', border: 'inverseAccent', weight: 'bold' },
  // "Зрозуміло" on a dark one-time hint (14.1–14.3): white, the same teal text in both themes.
  onInverse: { background: 'onInverse', text: 'primary', border: null, weight: 'bold' },
  // Adds a new item at the end of a list: "Новий кабінет" (9.1), "+ Новий кабінет" (9.2).
  dashed: { background: 'bg', text: 'primaryText', border: 'primaryBorder', weight: 'semibold', dashed: true },
};
const DISABLED_LOOKS: Record<'bg' | 'surface', Look> = {
  bg: { background: 'surface', text: 'textMuted', border: null, weight: 'semibold' },
  surface: { background: 'border', text: 'textMuted', border: null, weight: 'bold' },
};

/** Every text button of the app. */
export const Button = ({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  icon: Icon,
  accessibilityLabel,
  checked,
  disabled = false,
  disabledOn = 'bg',
  style,
}: ButtonProps) => {
  const { colors, size: sizes, radius, space } = useTheme();
  const look = disabled ? DISABLED_LOOKS[disabledOn] : LOOKS[variant];
  const large = size === 'large';
  // A label that wraps at a large font fills the width, so its icon would sit at the edge: the button
  // then shows the label alone. Kept for that label, so the icon does not come back and wrap it again.
  const [wrappedLabel, setWrappedLabel] = useState<string | null>(null);
  const showIcon = Icon !== undefined && wrappedLabel !== label;

  return (
    <Tappable
      onFill={look.background === 'primary' || look.background === 'danger'}
      accessibilityRole={checked === undefined ? 'button' : 'radio'}
      accessibilityLabel={accessibilityLabel ?? spokenText(label)}
      accessibilityState={checked === undefined ? { disabled } : { disabled, checked }}
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          minHeight: large ? sizes.controlLarge : sizes.control,
          borderRadius: large ? radius.lg : radius.md,
          overflow: 'hidden',
          backgroundColor: colors[look.background],
          borderWidth: look.border ? (large || look.dashed ? space.xxs : space.hairline) : 0,
          borderColor: look.border ? colors[look.border] : undefined,
          borderStyle: look.dashed ? 'dashed' : 'solid',
          paddingHorizontal: space.md,
          // A label that wraps at a large font keeps off the edges.
          paddingVertical: space.sm,
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm }}>
        {showIcon && <Icon size={sizes.iconSmall} color={colors[look.text]} />}
        <Text
          variant={large ? 'emphasis' : 'caption'}
          weight={look.weight}
          color={look.text}
          style={{ textAlign: 'center', flexShrink: 1 }}
          onTextLayout={showIcon ? (event) => event.nativeEvent.lines.length > 1 && setWrappedLabel(label) : undefined}
        >
          {label}
        </Text>
      </View>
    </Tappable>
  );
};
