import { Check } from '@/ui/icons';

import { useTheme } from '@/theme/theme';
import { Tappable } from '@/ui/Tappable';
import { Text } from '@/ui/Text';

export type MarkPillProps = {
  /** What the mark says: «Прийшов», «Не прийшов», «Підтвердив», «Не взяв слухавку». */
  label: string;
  /** A good mark is teal with a check; a bad one is red; a warning (a call not answered) is amber. */
  tone: 'good' | 'bad' | 'warning';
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
  const background = { good: colors.primarySoft, bad: colors.dangerSoft, warning: colors.warningSoft }[tone];
  const text = ({ good: 'primaryText', bad: 'dangerText', warning: 'warningText' } as const)[tone];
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
        backgroundColor: background,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
      }}
    >
      {good && <Check size={size.iconSmall} color={colors.primaryText} />}
      <Text variant="caption" weight="bold" color={text}>
        {`${label} ▾`}
      </Text>
    </Tappable>
  );
};
