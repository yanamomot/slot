import { AccessibilityInfo } from 'react-native';

import { reportError } from '@/features/crashes/reportProblem';

/** How long a toast stays: never less than `minimumMs`, longer when Android's "Time to take action" asks for it. */
export const toastDurationMs = async (minimumMs: number): Promise<number> => {
  try {
    return Math.max(minimumMs, await AccessibilityInfo.getRecommendedTimeoutMillis(minimumMs));
  } catch (error: unknown) {
    reportError('Could not read the accessibility timeout', error);
    return minimumMs;
  }
};
