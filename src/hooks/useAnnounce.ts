import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Has TalkBack say a message when it appears or changes: a live region stays silent on a view that
 * mounts together with its text. */
export const useAnnounce = (message: string | null) => {
  useEffect(() => {
    if (message !== null) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
};
