import { Check } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Text } from './Text';
import { Tappable } from './Tappable';

export type CheckOptionProps = {
  label: string;
  /** A second line under the label ("09:00–16:00"). */
  hint?: string;
  checked: boolean;
  onPress: () => void;
  /** Cannot be picked now: muted, and a tap does nothing. */
  disabled?: boolean;
  /** Read instead of the label, when the label is short ("Пн" → "Понеділок"). */
  accessibilityLabel?: string;
};

/** One of several answers that can be picked together ("На які дні?"), the square sibling of
 * RadioOption. */
export const CheckOption = ({
  label,
  hint,
  checked,
  onPress,
  disabled = false,
  accessibilityLabel,
}: CheckOptionProps) => {
  const { colors, size, radius, space } = useTheme();
  const mark = size.iconSmall + space.xs;

  return (
    <Tappable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={{
        flexGrow: 1,
        minHeight: size.control,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.sm,
        paddingHorizontal: space.lg,
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: disabled ? colors.surfaceMuted : colors.surface,
        borderWidth: checked ? space.xxs : space.hairline,
        borderColor: checked ? colors.primaryRing : colors.border,
      }}
    >
      <View
        style={{
          width: mark,
          height: mark,
          borderRadius: radius.xs,
          borderWidth: checked ? 0 : space.xxs,
          borderColor: colors.borderInput,
          backgroundColor: checked ? colors.primary : colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked && <Check size={size.iconSmall} color={colors.onPrimary} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text weight="semibold" color={disabled ? 'textMuted' : 'text'}>
          {label}
        </Text>
        {hint !== undefined && (
          <Text variant="caption" color="textMuted">
            {hint}
          </Text>
        )}
      </View>
    </Tappable>
  );
};
