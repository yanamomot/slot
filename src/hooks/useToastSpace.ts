import { useUndo } from '@/data/undo';
import { useTheme } from '@/theme/theme';
import { useToastArea } from '@/ui/toastArea';
import { toastSpace } from '@/ui/toastPlacement';

/** What a scroll adds to its bottom padding while the toast shows, so its last item can be scrolled
 * clear of it. */
export const useToastSpace = (): number => {
  const { undoOffer } = useUndo();
  const { toastHeight } = useToastArea();
  const { space } = useTheme();
  return toastSpace(undoOffer !== null, toastHeight, space);
};
