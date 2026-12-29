import { CloudCheck, RotateCcw, TriangleAlert, type LucideIcon } from './icons';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

export type BannerTone = 'call' | 'repeat' | 'saved' | 'info' | 'warning' | 'danger';

export type BannerProps = {
  /** call: the number came from a call (a green dot); repeat: the person came from search (8.2);
   * saved: everything is in the cloud (12.1); info: a plain note (6.3), with an icon only when given (13.9); warning: something to check
   * before going on; danger: something that stops the way on (13.3). */
  tone: BannerTone;
  /** In place of the tone's own icon, for a warning or a danger with a cause of its own (13.2, 13.3);
   * null for none, where the title says it all (13.10). */
  icon?: LucideIcon | null;
  /** Text lines; the caller picks their weight. */
  children: ReactNode;
  /** A button under the text, across the whole banner (13.6, 13.7). */
  action?: ReactNode;
  /** TalkBack says a change of the text by itself; off where the caller announces it, so it is not
   * said twice. */
  live?: boolean;
};

/** A tinted block at the top of a step: the number from a call (2.2), a possible repeat (2.4). */
export const Banner = ({ tone, icon, children, action, live = true }: BannerProps) => {
  const { colors, size, radius, space } = useTheme();
  const call = tone === 'call';
  const palette =
    tone === 'warning'
      ? { background: colors.warningSoft, border: colors.warningBorder, text: colors.warningText }
      : tone === 'danger'
        ? { background: colors.dangerSoft, border: colors.dangerBorder, text: colors.dangerText }
        : { background: colors.primarySoft, border: colors.primaryBorder, text: colors.primaryText };
  const Icon =
    icon === null ? null : (icon ?? (tone === 'repeat' ? RotateCcw : tone === 'saved' ? CloudCheck : TriangleAlert));

  return (
    <View
      accessibilityLiveRegion={live ? 'polite' : 'none'}
      style={{
        gap: space.md,
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.md,
        borderWidth: space.hairline,
        backgroundColor: palette.background,
        borderColor: palette.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: call ? 'center' : 'flex-start', gap: space.md }}>
        {(tone === 'info' && icon === undefined) || Icon === null ? null : call ? (
          <View
            style={{
              width: space.md + space.xs * 2,
              height: space.md + space.xs * 2,
              borderRadius: radius.full,
              borderWidth: space.xs,
              borderColor: colors.successHalo,
              backgroundColor: colors.success,
            }}
          />
        ) : (
          <Icon size={size.iconSmall} color={palette.text} />
        )}
        <View style={{ flex: 1 }}>{children}</View>
      </View>
      {action}
    </View>
  );
};
