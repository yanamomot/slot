import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True while the system setting "Remove animations" is on. */
export const useReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduced(enabled);
      })
      .catch((error: unknown) => {
        console.error('Could not read the reduce motion setting', error);
      });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
};
