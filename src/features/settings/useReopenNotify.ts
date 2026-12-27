import { useEffect, useEffectEvent } from 'react';

import { useData } from '@/data/store';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

import { readSavedChange, writeSavedChange } from './savedChange';

/** On a start of the app, opens the list of whom to call if "Готово" was not pressed on it. A list none
 * of whose visits is in the records any more is forgotten. */
export const useReopenNotify = (): void => {
  const router = useGuardedRouter();
  const { appointments } = useData();
  const reopen = useEffectEvent(() => {
    const saved = readSavedChange();
    if (!saved) return;
    if (saved.visits.some((visit) => appointments.some(({ id }) => id === visit.id))) router.push('/clinic/notify');
    else writeSavedChange(null);
  });
  useEffect(() => reopen(), []);
};
