import { View } from 'react-native';

import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

/** Why the day cannot be booked: it is gone by («Записати» is not there), or no service can be booked
 * («+ Записати» is grey). */
export type BookingBlock = 'past' | 'noServices';

/** The note on why the day cannot be booked (2.1), at the top of the day's list: in the header, which
 * does not scroll, a large phone font would leave the visits almost no room. With no services it opens
 * them. */
export const BookingNote = ({ block }: { block: BookingBlock }) => {
  const router = useGuardedRouter();
  const { space } = useTheme();
  return (
    <View style={{ paddingTop: space.lg, paddingHorizontal: space.lg, gap: space.md }}>
      {block === 'past' ? (
        <Text variant="caption" weight="semibold" color="textMuted">
          Записати на минулий день не можна. Виберіть сьогодні або пізніший день.
        </Text>
      ) : (
        <>
          <Text variant="caption" weight="semibold" color="textMuted" accessibilityLiveRegion="polite">
            Немає послуг для запису
          </Text>
          <Button label="Відкрити налаштування" variant="soft" onPress={() => router.push('/clinic/services')} />
        </>
      )}
    </View>
  );
};
