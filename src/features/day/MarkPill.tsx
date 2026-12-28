import { Check } from '@/ui/icons';

import { useTheme } from '@/theme/theme';
import { Tappable } from '@/ui/Tappable';
import { Text } from '@/ui/Text';

export type MarkPillProps = {
  /** What the mark says: «Прийшов», «Не прийшов», «Підтвердив». */
  label: string;
  /** A good mark is teal with a check; a bad one is red. */
  tone: 'good' | 'bad';
  /** What TalkBack says: the person and the mark, as "Змінити позначку: …". */
  accessibilityLabel: string;
  /** Opens the choice of another mark. */
  onPress: () => void;
};

/** A mark already made on a visit, as a small button that opens the choice to change it ("Прийшов ▾",
 * 7.6). The same look on the day, the visit card and the reminder calls. */
export const MarkPill = ({ label, tone, accessibilityLabel, onPress }: MarkPillProps) => {
  const { colors, size, radius, space } = useTheme();
  const good = tone === 'good';
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      // As small as its label in a card's column too (the reminder calls), not a bar across the card.
      style={{
        alignSelf: 'flex-start',
        minHeight: size.control,
        paddingHorizontal: space.md,
        borderRadius: radius.md,
        overflow: 'hidden',
        backgroundColor: good ? colors.primarySoft : colors.dangerSoft,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
      }}
    >
      {good && <Check size={size.iconSmall} color={colors.primaryText} />}
      <Text variant="caption" weight="bold" color={good ? 'primaryText' : 'dangerText'}>
        {`${label} ▾`}
      </Text>
    </Tappable>
  );
};
