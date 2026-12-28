import { useState } from 'react';
import { View, type TextLayoutEvent } from 'react-native';

import { formatShortDate, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { hasBrokenWord } from '@/ui/brokenWord';
import { Card } from '@/ui/Card';
import { Tappable } from '@/ui/Tappable';
import { Text } from '@/ui/Text';

import type { CloseEdge } from './closeDraft';

export type DateBoxesProps = {
  from: DayKey;
  to: DayKey;
  /** Opens the calendar for one end of the range. */
  onPick: (edge: CloseEdge) => void;
};

/** "з" and "по" of a range of closed days (11.1), side by side. When a date would break inside a word there
 * (a large phone font), one goes under the other. */
export const DateBoxes = ({ from, to, onPick }: DateBoxesProps) => {
  const { colors, radius, space } = useTheme();
  // Remembered per range, so the boxes do not flip back and forth once they have stacked.
  const [stackedRange, setStackedRange] = useState<string | null>(null);
  const range = `${from} ${to}`;
  const stacked = stackedRange === range;
  const onTextLayout = (event: TextLayoutEvent) => {
    if (!stacked && hasBrokenWord(event)) setStackedRange(range);
  };

  return (
    <View style={[{ gap: space.md }, stacked ? null : { flexDirection: 'row', alignItems: 'center' }]}>
      {(
        [
          { edge: 'from', day: from, word: 'з', spoken: 'З' },
          { edge: 'to', day: to, word: 'по', spoken: 'По' },
        ] as const
      ).map(({ edge, day, word, spoken }) => (
        <View
          key={edge}
          style={[{ flexDirection: 'row', alignItems: 'center', gap: space.md }, stacked ? null : { flex: 1 }]}
        >
          {edge === 'to' && !stacked && <Text color="textMuted">—</Text>}
          <Card style={{ flex: 1, borderColor: colors.borderInput }}>
            <Tappable
              accessibilityRole="button"
              accessibilityLabel={`${spoken}: ${formatShortDate(day)}`}
              onPress={() => onPick(edge)}
              style={{
                alignItems: 'center',
                paddingVertical: space.sm,
                borderRadius: radius.md,
                overflow: 'hidden',
              }}
            >
              <Text variant="caption" color="textMuted">
                {word}
              </Text>
              <Text weight="bold" onTextLayout={onTextLayout}>
                {formatShortDate(day)}
              </Text>
            </Tappable>
          </Card>
        </View>
      ))}
    </View>
  );
};
