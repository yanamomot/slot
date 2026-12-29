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
    // Each call reads `router` when she taps, not when the screen first draws: until the first render
    // of the app has finished, Expo Router's methods are ones that throw.
    return {
      push: once((...args: Parameters<typeof router.push>) => router.push(...args)),
      navigate: once((...args: Parameters<typeof router.navigate>) => router.navigate(...args)),
      replace: once((...args: Parameters<typeof router.replace>) => router.replace(...args)),
      back: once(() => router.back()),
      dismissTo: once((...args: Parameters<typeof router.dismissTo>) => router.dismissTo(...args)),
      dismissAll: once(() => router.dismissAll()),
      setParams: (...args: Parameters<typeof router.setParams>) => router.setParams(...args),
    };
  }, [navigation]);
};
