import { CloudCheck, RotateCcw, TriangleAlert } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

export type BannerTone = 'call' | 'repeat' | 'saved' | 'info' | 'warning';

export type BannerProps = {
  /** call: the number came from a call (a green dot); repeat: the person came from search (8.2);
   * saved: everything is in the cloud (12.1); info: a plain note (6.3); warning: something to check
   * before going on. */
  tone: BannerTone;
  /** Text lines; the caller picks their weight. */
  children: ReactNode;
};

/** A tinted block at the top of a step: the number from a call (2.2), a possible repeat (2.4). */
export const Banner = ({ tone, children }: BannerProps) => {
  const { colors, size, radius, space } = useTheme();
  const call = tone === 'call';
  const soft = tone !== 'warning';

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: call ? 'center' : 'flex-start',
        gap: space.md,
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.md,
        borderWidth: space.hairline,
        backgroundColor: soft ? colors.primarySoft : colors.warningSoft,
        borderColor: soft ? colors.primaryBorder : colors.warningBorder,
      }}
    >
      {tone === 'info' ? null : tone === 'repeat' ? (
        <RotateCcw size={size.iconSmall} color={colors.primaryText} />
      ) : tone === 'saved' ? (
        <CloudCheck size={size.iconSmall} color={colors.primaryText} />
      ) : call ? (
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
        <TriangleAlert size={size.iconSmall} color={colors.warningText} />
      )}
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
};
