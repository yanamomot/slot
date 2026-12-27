import { useSyncExternalStore } from 'react';
import { Linking } from 'react-native';

import { reportError } from '@/features/crashes/reportProblem';

// The number the dialer could not be opened with, for the sheet that tells her to dial it by hand. Kept
// here, outside React, so every "Подзвонити" stays a plain call of dial().
let failed: string | null = null;
const listeners = new Set<() => void>();

const setFailed = (phoneE164: string | null): void => {
  failed = phoneE164;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useFailedDial = (): string | null => useSyncExternalStore(subscribe, () => failed);

export const dismissFailedDial = (): void => setFailed(null);

/** Opens the phone's dialer with the number; the call itself is the user's. */
export const dial = (phoneE164: string): void => {
  Linking.openURL(`tel:${phoneE164}`).catch((error: unknown) => {
    reportError('Could not open the dialer', error);
    setFailed(phoneE164);
  });
};
