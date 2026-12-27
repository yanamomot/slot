import { useRef } from 'react';
import {
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { useTheme } from '@/theme/theme';

import { Text } from './Text';
import { wheelRowHeight } from './wheelRow';

/** Rows shown above and below the picked one. */
export const WHEEL_ROWS_AROUND = 2;

/** The height of a wheel row on this phone; the band of a WheelCard has the same. */
export const useWheelRow = (): number => {
  const { size, font, space } = useTheme();
  const { fontScale } = useWindowDimensions();
  return wheelRowHeight(size.controlCompact, font.size.time * font.lineHeight.tight, space.xs, fontScale);
};

export type WheelProps = {
  values: readonly string[];
  value: string;
  onChange: (value: string) => void;
  /** "Година", "Хвилини": read by TalkBack, which moves the wheel by swiping up and down. */
  accessibilityLabel: string;
};

/**
 * One column of a time picker (4.2): scrolls and stops on a value; a tap on a row picks it too.
 * Like a scroll-snap list on the web; the picked row is large and dark, the rest muted.
 */
export const Wheel = ({ values, value, onChange, accessibilityLabel }: WheelProps) => {
  const row = useWheelRow();
  const ref = useRef<ScrollViewInstance>(null);
  const index = values.indexOf(value);
  if (index === -1) {
    throw new Error(`${value} is not one of the wheel's values`);
  }

  const select = (at: number, animated: boolean) => {
    const next = values[at];
    if (next === undefined) return;
    ref.current?.scrollTo({ y: at * row, animated });
    if (next !== value) onChange(next);
  };
  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = values[Math.round(event.nativeEvent.contentOffset.y / row)];
    if (next !== undefined && next !== value) onChange(next);
  };

  return (
    // TalkBack's adjustable element is this wrapper: on the ScrollView its own scrolling takes the
    // increment and decrement gestures, so the value never changed.
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => select(index + (event.nativeEvent.actionName === 'increment' ? 1 : -1), true)}
      style={{ flex: 1, height: row * (WHEEL_ROWS_AROUND * 2 + 1) }}
    >
      <ScrollView
        importantForAccessibility="no-hide-descendants"
        ref={ref}
        snapToInterval={row}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        contentContainerStyle={{ paddingVertical: row * WHEEL_ROWS_AROUND }}
        onLayout={() => ref.current?.scrollTo({ y: index * row, animated: false })}
        onScrollEndDrag={settle}
        onMomentumScrollEnd={settle}
      >
        {values.map((item, at) => {
          const picked = item === value;
          return (
            <Pressable
              key={item}
              onPress={() => select(at, true)}
              style={{ height: row, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text
                variant={picked ? 'time' : 'emphasis'}
                weight={picked ? 'bold' : 'semibold'}
                color={picked ? 'text' : 'textMuted'}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};
