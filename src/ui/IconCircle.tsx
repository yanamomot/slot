import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';
import type { ColorToken } from '@/theme/tokens';

export type IconCircleProps = {
  icon: LucideIcon;
  /** compact: 44, beside a two-line row (a call 3.1, a permission 1.2); large: 60, above an empty state (2.1). */
  size?: 'compact' | 'large';
  color?: ColorToken;
  background?: ColorToken;
};

/** An icon on a round tinted spot that says what a row or an empty state is about. Decorative: no role. */
export const IconCircle = ({
  icon: Icon,
  size = 'compact',
  color = 'primaryText',
  background = 'primarySoft',
}: IconCircleProps) => {
  const { colors, size: sizes, radius } = useTheme();
  const large = size === 'large';
  const diameter = large ? sizes.controlLarge : sizes.controlCompact;

  return (
    <View
      style={{
        width: diameter,
        height: diameter,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors[background],
      }}
    >
      <Icon size={large ? sizes.icon : sizes.iconSmall} color={colors[color]} />
    </View>
  );
};
