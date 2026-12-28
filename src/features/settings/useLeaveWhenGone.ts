import { useEffect } from 'react';

import { useGuardedRouter } from '@/hooks/useGuardedRouter';

/** Back to "Перенести записи" from "Інший час" or its calendar when the visit they choose for is no longer
 * on the list: sync removed it, or it fits the schedule again. */
export const useLeaveWhenGone = (gone: boolean) => {
  const router = useGuardedRouter();
  useEffect(() => {
    if (gone) router.dismissTo('/clinic/conflicts');
  }, [gone, router]);
};
