import { useIsFocused, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useGuardedRouter } from '@/hooks/useGuardedRouter';

/** Back to the screen `href` names, under this one, once `when` holds: the subject of the screen is gone
 * (a sync cancelled the visit, the conflict left the list). Only from the screen in front: one under it
 * follows the records too, and its own leaving would pop the screen she is on. Where `href` is not in the
 * stack, it takes this screen's place (`dismissTo`). The guarded router leaves once, whatever `href`'s
 * identity on the next render. */
export const useDismissWhen = (when: boolean, href: Href) => {
  const router = useGuardedRouter();
  const focused = useIsFocused();
  useEffect(() => {
    if (when && focused) router.dismissTo(href);
  }, [when, focused, href, router]);
};
