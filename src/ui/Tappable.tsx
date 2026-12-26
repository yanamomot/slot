import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';

export type TappableProps = Omit<ComponentProps<typeof Pressable>, 'children'> & { children?: ReactNode };

/** A Pressable that shades itself while a finger is on it, so a tap is seen to count (no ripple: it
 * spread too loud on large cards). The shade is clipped to the control's own corners. */
export const Tappable = ({ children, style, ...props }: TappableProps) => {
  const { overlays } = useTheme();
  return (
    <Pressable
      {...props}
      style={(state) => [typeof style === 'function' ? style(state) : style, { overflow: 'hidden' }]}
    >
      {({ pressed }) => (
        <>
          {children}
          {pressed && (
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: overlays.pressed }]} />
          )}
        </>
      )}
    </Pressable>
  );
};
