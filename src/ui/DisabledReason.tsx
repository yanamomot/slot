import { useAnnounce } from '@/hooks/useAnnounce';

import { Text } from './Text';

/** Why the button under it is grey, so she knows what is still missing. `announce`: TalkBack says it too,
 * for a reason that appears under her finger (a refused save): a live region stays silent on a view that
 * mounts with its text. */
export const DisabledReason = ({ reason, announce = false }: { reason: string; announce?: boolean }) => {
  useAnnounce(announce ? reason : null);
  return (
    <Text
      variant="caption"
      weight="semibold"
      color="textMuted"
      accessibilityLiveRegion="polite"
      style={{ textAlign: 'center' }}
    >
      {reason}
    </Text>
  );
};
