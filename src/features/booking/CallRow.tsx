import { ArrowDownLeft, ArrowUpRight, ChevronRight, createLucideIcon, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import type { CallKind } from '@/data/types';
import { useTheme } from '@/theme/theme';
import type { ColorToken } from '@/theme/tokens';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';
import { Tappable } from '@/ui/Tappable';

// The missed-call arrow of the prototype (3.1), which Lucide does not have: down, then back up.
const MissedCall = createLucideIcon('MissedCall', [['path', { d: 'M6 7l8 8 4-4M18 11V7h-4', key: 'missed' }]]);

const KIND_LOOK: Record<CallKind, { icon: LucideIcon; color: ColorToken; background: ColorToken }> = {
  incoming: { icon: ArrowDownLeft, color: 'primaryText', background: 'primarySoft' },
  outgoing: { icon: ArrowUpRight, color: 'textMuted', background: 'surfaceMuted' },
  missed: { icon: MissedCall, color: 'dangerText', background: 'dangerSoft' },
};

export type CallRowProps = {
  kind: CallKind;
  /** The contact's name, or the number when it is not in the contacts. */
  title: string;
  /** The number, or "Не в контактах". */
  subtitle: string;
  /** "Пропущений · 09:52", or "Зараз на лінії" for the call in progress. */
  when: string;
  onLine: boolean;
  onPress: () => void;
};

/** One call in "Останні дзвінки" (3.1): a tap puts its number into step 1. */
export const CallRow = ({ kind, title, subtitle, when, onLine, onPress }: CallRowProps) => {
  const { colors, size, radius, space } = useTheme();
  const look = KIND_LOOK[kind];

  return (
    <Tappable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        minHeight: size.control,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.sm,
        paddingLeft: space.md,
        paddingRight: space.lg,
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: onLine ? space.xxs : space.hairline,
        borderColor: onLine ? colors.primaryRing : colors.border,
      }}
    >
      <IconCircle icon={look.icon} color={look.color} background={look.background} />
      <View style={{ flex: 1 }}>
        <Text variant="emphasis" weight="bold">
          {title}
        </Text>
        <Text variant="caption" color="textMuted">
          {subtitle}
        </Text>
        <Text
          variant="caption"
          weight="semibold"
          color={onLine ? 'primaryText' : kind === 'missed' ? 'dangerText' : 'textMuted'}
          accessibilityLiveRegion={onLine ? 'polite' : 'none'}
        >
          {when}
        </Text>
      </View>
      <ChevronRight size={size.iconSmall} color={colors.textMuted} />
    </Tappable>
  );
};
