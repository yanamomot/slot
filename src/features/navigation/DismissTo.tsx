import type { Href } from 'expo-router';

import { useAnnounceInFront } from '@/hooks/useAnnounce';

import { useDismissWhen } from './useDismissWhen';

/** Leaves this screen for one under it, as `Redirect` leaves it for a new one. A screen of a visit that can
 * no longer be changed goes back to the card it was opened from: `Redirect` would put a second card over
 * that one, and "Назад" would show the card again. `announce`: why it left, for TalkBack, which hears
 * only the header of the screen it lands on. */
export const DismissTo = ({ href, announce }: { href: Href; announce?: string }) => {
  useDismissWhen(true, href);
  useAnnounceInFront(announce ?? null);
  return null;
};
