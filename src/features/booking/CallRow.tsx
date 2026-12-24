import { ArrowDownLeft, ArrowUpRight, ChevronRight, createLucideIcon, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import type { CallKind } from '@/data/types';
import { useTheme } from '@/theme/theme';
import type { ColorToken } from '@/theme/tokens';
import { Text } from '@/ui/Text';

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
  const Icon = look.icon;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: colors.primarySoft }}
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
      <View
        style={{
          width: size.controlCompact,
          height: size.controlCompact,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors[look.background],
        }}
      >
        <Icon size={size.iconSmall} color={colors[look.color]} />
      </View>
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
        >
          {when}
        </Text>
      </View>
      <ChevronRight size={size.iconSmall} color={colors.textMuted} />
    </Pressable>
  );
};
