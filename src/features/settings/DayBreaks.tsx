import { Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import type { DayHours } from './room';
import { TimeBox } from './TimeBox';

export type DayBreaksProps = {
  /** "Пн": what TalkBack reads before each time. */
  dayName: string;
  breaks: readonly DayHours[];
  /** Per break, in the same order: it ends before it starts, falls outside the hours or overlaps another. */
  faults: readonly boolean[];
  onEdit: (index: number, edge: keyof DayHours) => void;
  onRemove: (index: number) => void;
  /** Absent when no break of the usual length fits into the day any more. */
  onAdd: (() => void) | undefined;
};

/** The breaks of one working day on "Години роботи" (10.2): each one's times and "Прибрати", then
 * "+ Перерва". */
export const DayBreaks = ({ dayName, breaks, faults, onEdit, onRemove, onAdd }: DayBreaksProps) => {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      {breaks.length > 0 && (
        <Text variant="caption" color="textMuted">
          {breaks.length === 1 ? 'Перерва' : 'Перерви'}
        </Text>
      )}
      {breaks.map((item, index) => (
        <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <TimeBox
            time={item.start}
            accessibilityLabel={`${dayName} перерва з`}
            invalid={faults[index] === true}
            onPress={() => onEdit(index, 'start')}
          />
          <Text color="textMuted">—</Text>
          <TimeBox
            time={item.end}
            accessibilityLabel={`${dayName} перерва до`}
            invalid={faults[index] === true}
            onPress={() => onEdit(index, 'end')}
          />
          <Button
            label="Прибрати"
            variant="muted"
            accessibilityLabel={`${dayName}: прибрати перерву ${item.start}–${item.end}`}
            onPress={() => onRemove(index)}
          />
        </View>
      ))}
      {faults.some(Boolean) && (
        <Text variant="caption" color="dangerText">
          Перерва має бути в робочих годинах і не перетинатися з іншою.
        </Text>
      )}
      {onAdd && (
        <Button
          label="Перерва"
          icon={Plus}
          variant="dashed"
          accessibilityLabel={`${dayName}: додати перерву`}
          onPress={onAdd}
        />
      )}
    </View>
  );
};
