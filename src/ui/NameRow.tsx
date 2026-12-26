import { useState, type ReactNode } from 'react';
import { View, type TextLayoutEvent } from 'react-native';

import { useTheme } from '@/theme/theme';

import { hasBrokenWord } from './brokenWord';
import { Text } from './Text';
import { Tappable } from './Tappable';

type TextLine = TextLayoutEvent['nativeEvent']['lines'][number];

export type NameRowProps = {
  name: string;
  /** A button or status shown beside the name, or below it when the name needs the whole width. */
  action?: ReactNode;
  /** Makes the name a link to the visit card (7.1): underlined, with a 52 touch area. */
  onOpen?: () => void;
  /** large: the person a screen is about (the visit card, 5.1). */
  size?: 'regular' | 'large';
};

/** A person's name with an action beside it. The name is never cut: when a word of it does not fit
 * beside the action (a long surname, a large phone font), the action moves below the name. */
export const NameRow = ({ name, action, onOpen, size = 'regular' }: NameRowProps) => {
  const variant = size === 'large' ? 'title' : 'body';
  const weight = size === 'large' ? 'bold' : 'semibold';
  const { colors, minHitArea, space } = useTheme();
  // Remembered per name, so the row does not flip back and forth once it has stacked.
  const [stackedName, setStackedName] = useState<string | null>(null);
  const stacked = stackedName === name;

  // Android draws its own underline tight to the letters and lets no one move it, so a link name
  // gets a line of ours under each of its lines, a little below the baseline (prototype 7.1).
  const [lines, setLines] = useState<readonly TextLine[]>([]);

  const onTextLayout = (event: TextLayoutEvent) => {
    if (hasBrokenWord(event) && !stacked) {
      setStackedName(name);
    }
    const next = event.nativeEvent.lines;
    const same =
      next.length === lines.length &&
      next.every((line, index) => line.y === lines[index]?.y && line.width === lines[index]?.width);
    if (onOpen && !same) setLines(next);
  };

  return (
    <View
      style={
        stacked
          ? { gap: space.xs, alignItems: 'flex-start' }
          : { flexDirection: 'row', alignItems: 'center', gap: space.md }
      }
    >
      {onOpen ? (
        <Tappable
          accessibilityRole="link"
          accessibilityHint="Відкриває запис"
          onPress={onOpen}
          style={{ minHeight: minHitArea, justifyContent: 'center', ...(stacked ? {} : { flex: 1 }) }}
        >
          <View>
            <Text variant={variant} weight={weight} onTextLayout={onTextLayout}>
              {name}
            </Text>
            {lines.map((line) => (
              <View
                key={line.y}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: line.x,
                  top: line.y + line.ascender + space.xs,
                  width: line.width,
                  height: space.hairline,
                  backgroundColor: colors.linkLine,
                }}
              />
            ))}
          </View>
        </Tappable>
      ) : (
        <Text variant={variant} weight={weight} style={stacked ? undefined : { flex: 1 }} onTextLayout={onTextLayout}>
          {name}
        </Text>
      )}
      {action}
    </View>
  );
};
