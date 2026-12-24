import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

export type PastToggleProps = {
  /** Visits of today that are over. */
  count: number;
  open: boolean;
  onToggle: () => void;
};

/** "Уже минули сьогодні · 3": shows or hides today's finished visits (7.5). */
export const PastToggle = ({ count, open, onToggle }: PastToggleProps) => {
  const { colors, size, radius, space } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      android_ripple={{ color: colors.primarySoft }}
      style={{
        minHeight: size.control,
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: colors.surfaceMuted,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingHorizontal: space.md,
      }}
    >
      <Text weight="semibold" color="textMuted" style={{ flex: 1 }}>
        {joinWithDots('Уже минули сьогодні', count)}
      </Text>
      {open && (
        <Text variant="caption" color="textMuted">
          сховати
        </Text>
      )}
      {open ? (
        <ChevronUp size={size.iconSmall} color={colors.textMuted} />
      ) : (
        <ChevronDown size={size.iconSmall} color={colors.textMuted} />
      )}
    </Pressable>
  );
};
