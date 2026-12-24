import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';

import { NAVIGATION_LOCK_MS } from '@/config';

/**
 * Expo Router's navigation for a screen, ignoring a repeated tap while a screen is opening: the first
 * push, replace, back or dismiss locks the screen's navigation until the screen is in front again.
 * Without it a quick double tap opens a screen twice or goes back two screens.
 */
export const useGuardedRouter = () => {
  const navigation = useNavigation();
  const busy = useRef(false);

  useFocusEffect(
    useCallback(() => {
      busy.current = false;
    }, []),
  );

  // One object for the screen's life: screens put it in hook dependencies (the "Назад" handler of 2.5).
  return useMemo(() => {
    const once =
      <Args extends unknown[]>(go: (...args: Args) => void) =>
      (...args: Args) => {
        if (busy.current) return;
        busy.current = true;
        go(...args);
        setTimeout(() => {
          if (navigation.isFocused()) busy.current = false;
        }, NAVIGATION_LOCK_MS);
      };
    return {
      push: once(router.push),
      navigate: once(router.navigate),
      replace: once(router.replace),
      back: once(router.back),
      dismissTo: once(router.dismissTo),
      dismissAll: once(router.dismissAll),
      setParams: router.setParams,
    };
  }, [navigation]);
};
