import { useWindowDimensions, View } from 'react-native';

import { useAnnounce } from '@/hooks/useAnnounce';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { TimeInput } from '@/ui/TimeInput';

import type { DayHours } from './room';

export type DayBreaksProps = {
  /** "Пн": what TalkBack reads before each time. */
  dayName: string;
  breaks: readonly DayHours[];
  /** Per break, in the same order: it ends before it starts, falls outside the hours or overlaps another. */
  faults: readonly boolean[];
  onChange: (index: number, edge: keyof DayHours, time: string) => void;
  onRemove: (index: number) => void;
  onUnfinished: (unfinished: boolean) => void;
};

/** The breaks of one working day on "Години роботи" (10.2): each one's times and "Прибрати". Nothing
 * when the day has none. */
export const DayBreaks = ({ dayName, breaks, faults, onChange, onRemove, onUnfinished }: DayBreaksProps) => {
  const { size, space } = useTheme();
  const { fontScale } = useWindowDimensions();
  // What the two times and the dash need; "Прибрати" goes under them when a large font leaves it no room.
  const timesWidth = (size.controlLarge * 2 + space.xl) * fontScale;
  const fault = faults.some(Boolean) ? 'Перерва має бути в робочих годинах і не перетинатися з іншою.' : null;
  useAnnounce(fault);
  if (breaks.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" color="textMuted">
        {breaks.length === 1 ? 'Перерва' : 'Перерви'}
      </Text>
      {breaks.map((item, index) => (
        <View
          key={index}
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: space.md,
          }}
        >
          <View
            style={{ flexGrow: 1, flexBasis: timesWidth, flexDirection: 'row', alignItems: 'center', gap: space.md }}
          >
            <TimeInput
              time={item.start}
              accessibilityLabel={`${dayName} перерва з`}
              invalid={faults[index] === true}
              onChange={(time) => onChange(index, 'start', time)}
              onUnfinished={onUnfinished}
            />
            <Text color="textMuted">–</Text>
            <TimeInput
              time={item.end}
              accessibilityLabel={`${dayName} перерва до`}
              invalid={faults[index] === true}
              onChange={(time) => onChange(index, 'end', time)}
              onUnfinished={onUnfinished}
            />
          </View>
          <Button
            label="Прибрати"
            variant="muted"
            accessibilityLabel={`${dayName}: прибрати перерву ${item.start}–${item.end}`}
            onPress={() => onRemove(index)}
          />
        </View>
      ))}
      {fault !== null && (
        <Text variant="caption" color="dangerText">
          {fault}
        </Text>
      )}
    </View>
  );
};
