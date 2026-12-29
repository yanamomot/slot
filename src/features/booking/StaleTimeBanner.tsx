import { useIsFocused } from 'expo-router';

import { useAnnounce } from '@/hooks/useAnnounce';
import { Banner } from '@/ui/Banner';
import { Text } from '@/ui/Text';

/** Why the time picked on a time step cannot stay (`staleText`). */
export const StaleTimeBanner = ({ message }: { message: string }) => {
  // It mounts together with its text, which a live region does not say. Only from the screen in front, also
  // once the app comes back to it after a refused save.
  const focused = useIsFocused();
  useAnnounce(focused ? message : null);
  return (
    <Banner tone="warning" live={false}>
      <Text weight="bold" color="warningText">
        {message}
      </Text>
    </Banner>
  );
};
