import { useNavigation, type Href } from 'expo-router';

import { useGuardedRouter } from '@/hooks/useGuardedRouter';

import { useMoveDraft } from './draft';

/** Leaves the card and its steps once a change of the visit is saved. A card opened from step 1 of a
 * booking closes over it, so the booking is as she left it; any other goes to `otherwise`. */
export const useLeaveVisit = () => {
  const router = useGuardedRouter();
  const navigation = useNavigation();
  const { from } = useMoveDraft();

  return (otherwise: Href) => {
    if (from !== 'booking') {
      router.dismissTo(otherwise);
      return;
    }
    // The screens of a visit are a stack of their own: its parent holds the card as one route.
    const parent = navigation.getParent();
    if (!parent) throw new Error('The visit card has no screen to return to');
    parent.goBack();
  };
};
