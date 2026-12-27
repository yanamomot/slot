import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, View, type TextLayoutEvent } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { MS_PER_SECOND } from '@/format/date';
import { useTheme } from '@/theme/theme';

import { Button } from './Button';
import { Text } from './Text';
import { toastDurationMs } from './toastTiming';

export type UndoToastProps = {
  /** "Бондар перенесено на", "Запис Бондар скасовано". */
  text: string;
  /** A bold second line ("Чт, 17 грудня, 10:30"). */
  detail: string | null;
  seconds: number;
  onUndo: () => void;
  /** The time is over: the change stays. */
  onEnd: () => void;
};

/** The dark toast after a change that can be taken back (5.5, 6.2); the bar shows the time left. */
export const UndoToast = ({ text, detail, seconds, onUndo, onEnd }: UndoToastProps) => {
  const { colors, radius, space } = useTheme();
  const left = useSharedValue(1);
  // The timer starts once per toast; a new onEnd from a re-render must not restart it.
  const end = useEffectEvent(onEnd);
  // Beside the button each line must fit; when one wraps (a large system font), the button goes below.
  const [stacked, setStacked] = useState(false);
  const onLineLayout = (event: TextLayoutEvent) => {
    if (event.nativeEvent.lines.length > 1) setStacked(true);
  };

  // Said aloud as it appears: a live region that mounts with its text is often not announced by TalkBack.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(detail === null ? text : `${text} ${detail}`);
  }, [text, detail]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    void toastDurationMs(seconds * MS_PER_SECOND).then((duration) => {
      if (gone) return;
      // The bar tells how long "Відмінити" stays, so it runs even with animations turned off.
      left.value = withTiming(0, { duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
      timer = setTimeout(() => end(), duration);
    });
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [left, seconds]);

  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: left.value }] }));

  return (
    <View
      style={{
        backgroundColor: colors.inverseSurface,
        borderRadius: radius.lg,
        padding: space.lg,
        paddingBottom: space.md,
        gap: space.md,
      }}
    >
      <View style={stacked ? { gap: space.md } : { flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={stacked ? undefined : { flex: 1 }}>
          <Text variant="caption" color="onInverse" onTextLayout={onLineLayout}>
            {text}
          </Text>
          {detail !== null && (
            <Text weight="bold" color="onInverse" onTextLayout={onLineLayout}>
              {detail}
            </Text>
          )}
        </View>
        <View style={stacked ? { alignSelf: 'flex-end' } : undefined}>
          <Button label="Відмінити" variant="inverse" onPress={onUndo} />
        </View>
      </View>
      <Animated.View
        style={[
          {
            height: space.xs,
            borderRadius: radius.full,
            backgroundColor: colors.inverseAccent,
            transformOrigin: 'left',
          },
          bar,
        ]}
      />
    </View>
  );
};
