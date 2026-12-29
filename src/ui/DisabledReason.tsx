import { Text } from './Text';

/** Why the button under it is grey, so she knows what is still missing. `live`: TalkBack says a change of
 * it by itself; off where the screen announces it (a live region stays silent on a view that mounts with
 * its text, and both together would say it twice). */
export const DisabledReason = ({ reason, live = true }: { reason: string; live?: boolean }) => (
  <Text
    variant="caption"
    weight="semibold"
    color="textMuted"
    accessibilityLiveRegion={live ? 'polite' : 'none'}
    style={{ textAlign: 'center' }}
  >
    {reason}
  </Text>
);
