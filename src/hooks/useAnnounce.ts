import { useEffect } from 'react';
import { useIsFocused } from 'expo-router';
import { AccessibilityInfo } from 'react-native';

/** Has TalkBack say a message when it appears or changes: a live region stays silent on a view that
 * mounts together with its text. */
export const useAnnounce = (message: string | null) => {
  useEffect(() => {
    if (message !== null) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
};

/** `useAnnounce` from the screen in front only. A screen under another one still follows the records (a
 * sync, the clock), and both would speak; a screen she comes back to says it again. */
export const useAnnounceInFront = (message: string | null) => {
  const focused = useIsFocused();
  useAnnounce(focused ? message : null);
};
