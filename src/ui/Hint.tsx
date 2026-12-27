import { useEffect, useState, type RefObject } from 'react';
import { Modal, ScrollView, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { joinWithDots } from '@/format/text';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useTheme } from '@/theme/theme';

import { Button } from './Button';
import { hintPlacement, type TargetRect } from './hintPlacement';
import { Text } from './Text';

export type HintProps = {
  visible: boolean;
  /** The view the arrow points at; it needs `collapsable={false}` to be measured on Android. */
  target: RefObject<ViewInstance | null>;
  title: string;
  body: string;
  /** "Зрозуміло", and the system Back, which works as it does everywhere. */
  onDismiss: () => void;
};

/** A one-time hint (14.1–14.3): a dark card with an arrow at one button, over a lightly dimmed screen.
 * Only "Зрозуміло" closes it; a tap on the screen beside it does nothing. */
export const Hint = ({ visible, target, title, body, onDismiss }: HintProps) => {
  const { colors, radius, size, space } = useTheme();
  const window = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [rect, setRect] = useState<TargetRect | null>(null);

  // The target is measured once the screen under the hint has laid out, and again when the window
  // changes (a larger system font, a turned phone).
  useEffect(() => {
    if (!visible) return;
    const frame = requestAnimationFrame(() => {
      target.current?.measureInWindow((x, y, width, height) => setRect({ x, y, width, height }));
    });
    return () => cancelAnimationFrame(frame);
  }, [visible, target, window.width, window.height]);

  const placement =
    rect === null
      ? null
      : hintPlacement({
          target: rect,
          windowWidth: window.width,
          windowHeight: window.height,
          insets,
          margin: space.lg,
          gap: space.md,
          radius: radius.lg,
          arrow: size.hintArrow,
        });

  return (
    <Modal
      visible={visible && placement !== null}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={{ flex: 1, backgroundColor: colors.hintScrim }}>
        {placement && (
          <View
            accessibilityViewIsModal
            style={{
              position: 'absolute',
              left: space.lg,
              right: space.lg,
              ...(placement.side === 'below' ? { top: placement.offset } : { bottom: placement.offset }),
              maxHeight: placement.maxHeight,
              backgroundColor: colors.inverseSurface,
              borderRadius: radius.lg,
              padding: space.lg,
              gap: space.md,
            }}
          >
            <View
              style={{
                position: 'absolute',
                left: placement.arrowLeft,
                ...(placement.side === 'below' ? { top: -size.hintArrow / 2 } : { bottom: -size.hintArrow / 2 }),
                width: size.hintArrow,
                height: size.hintArrow,
                backgroundColor: colors.inverseSurface,
                transform: [{ rotate: '45deg' }],
              }}
            />
            <Text variant="caption" weight="semibold" color="inverseAccent">
              {joinWithDots('Підказка', '1 раз')}
            </Text>
            <Text variant="emphasis" weight="bold" color="onInverse" accessibilityRole="header">
              {title}
            </Text>
            <ScrollView style={{ flexGrow: 0 }}>
              <Text color="onInverse">{body}</Text>
            </ScrollView>
            <Button label="Зрозуміло" variant="onInverse" onPress={onDismiss} />
          </View>
        )}
      </View>
    </Modal>
  );
};
