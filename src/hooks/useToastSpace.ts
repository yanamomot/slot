import { useData } from '@/data/store';
import { useTheme } from '@/theme/theme';
import { useToastArea } from '@/ui/toastArea';
import { toastSpace } from '@/ui/toastPlacement';

/** What a scroll adds to its bottom padding while the toast shows, so its last item can be scrolled
 * clear of it. */
export const useToastSpace = (): number => {
  const { undoOffer } = useData();
  const { toastHeight } = useToastArea();
  const { space } = useTheme();
  return toastSpace(undoOffer !== null, toastHeight, space);
};
