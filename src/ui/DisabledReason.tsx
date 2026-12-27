import { Text } from './Text';

/** Why the button under it is grey, so she knows what is still missing. */
export const DisabledReason = ({ reason }: { reason: string }) => (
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
