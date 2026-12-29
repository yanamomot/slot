import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useAnnounce } from '@/hooks/useAnnounce';

/** Leaves this screen for one under it, as `Redirect` leaves it for a new one. A screen of a visit that can
 * no longer be changed goes back to the card it was opened from: `Redirect` would put a second card over
 * that one, and "Назад" would show the card again. Where the screen is not in the stack, it takes this
 * screen's place. `announce`: why it left, for TalkBack, which hears only the header of the screen it
 * lands on. */
export const DismissTo = ({ href, announce }: { href: Href; announce?: string }) => {
  const router = useRouter();
  useAnnounce(announce ?? null);
  useEffect(() => {
    router.dismissTo(href);
  }, [router, href]);
  return null;
};
