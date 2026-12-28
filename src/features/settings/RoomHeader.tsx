import { useState } from 'react';
import { View, type TextLayoutEvent } from 'react-native';

import { useTheme } from '@/theme/theme';
import { hasBrokenWord } from '@/ui/brokenWord';
import { Button } from '@/ui/Button';
import { Tappable } from '@/ui/Tappable';
import { Text } from '@/ui/Text';

export type RoomHeaderProps = {
  name: string;
  /** The hours, or «Приховано» for a hidden room. */
  line: string;
  hidden: boolean;
  onOpen: () => void;
  /** «+ послуга»; null for a hidden room. */
  onAddService: (() => void) | null;
};

/** A room on «Послуги й кабінети» (9.1): its name and hours open the room's form, «+ послуга» adds a
 * service to it. When a word or a time would break beside the actions (a large phone font), the actions
 * move under the text, as in `ClosureRow`. */
export const RoomHeader = ({ name, line, hidden, onOpen, onAddService }: RoomHeaderProps) => {
  const { size, space } = useTheme();
  // Remembered per text, so the row does not flip back and forth once it has stacked.
  const [stackedText, setStackedText] = useState<string | null>(null);
  const text = `${name}\n${line}`;
  const stacked = stackedText === text;
  const onTextLayout = (event: TextLayoutEvent) => {
    if (!stacked && hasBrokenWord(event)) setStackedText(text);
  };

  return (
    <View
      style={[
        { gap: space.md, paddingTop: space.xs },
        stacked ? { alignItems: 'flex-start' } : { flexDirection: 'row', alignItems: 'center' },
      ]}
    >
      <Tappable
        accessibilityRole="button"
        accessibilityLabel={`Змінити кабінет: ${name}, ${line}`}
        onPress={onOpen}
        style={[
          { minHeight: size.control, gap: space.md },
          stacked ? { alignSelf: 'stretch' } : { flex: 1, flexDirection: 'row', alignItems: 'center' },
        ]}
      >
        <View style={stacked ? undefined : { flex: 1 }}>
          <Text weight="bold" onTextLayout={onTextLayout}>
            {name}
          </Text>
          <Text variant="caption" weight={hidden ? 'bold' : undefined} color="textMuted" onTextLayout={onTextLayout}>
            {line}
          </Text>
        </View>
        {/* It names the room, so the hint's «Змінити» stays the service rows' word. */}
        <Text variant="caption" weight="semibold" color="primaryText">
          Змінити кабінет
        </Text>
      </Tappable>
      {onAddService && (
        <Button label="+ послуга" variant="soft" accessibilityLabel={`Нова послуга: ${name}`} onPress={onAddService} />
      )}
    </View>
  );
};
