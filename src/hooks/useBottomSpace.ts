import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';

/** The bottom padding of a scroll that reaches the screen's edge, so its last item stands clear of the
 * system navigation bar, like the one under a `BottomBar`. */
export const useBottomSpace = (): number => {
  const { space } = useTheme();
  return useSafeAreaInsets().bottom + space.xl;
};
