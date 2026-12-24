import { useState, type ReactNode } from 'react';
import { Pressable, View, type TextLayoutEvent } from 'react-native';

import { useTheme } from '@/theme/theme';

import { hasBrokenWord } from './brokenWord';
import { Text } from './Text';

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
  const { minHitArea, space } = useTheme();
  // Remembered per name, so the row does not flip back and forth once it has stacked.
  const [stackedName, setStackedName] = useState<string | null>(null);
  const stacked = stackedName === name;

  const onTextLayout = (event: TextLayoutEvent) => {
    if (hasBrokenWord(event) && !stacked) {
      setStackedName(name);
    }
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
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Відкриває запис"
          onPress={onOpen}
          style={{ minHeight: minHitArea, justifyContent: 'center', ...(stacked ? {} : { flex: 1 }) }}
        >
          <Text
            variant={variant}
            weight={weight}
            onTextLayout={onTextLayout}
            style={{ textDecorationLine: 'underline' }}
          >
            {name}
          </Text>
        </Pressable>
      ) : (
        <Text variant={variant} weight={weight} style={stacked ? undefined : { flex: 1 }} onTextLayout={onTextLayout}>
          {name}
        </Text>
      )}
      {action}
    </View>
  );
};
