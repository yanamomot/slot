import { useState } from 'react';
import type { TextLayoutEvent } from 'react-native';

import { hasBrokenWord } from '@/ui/brokenWord';

/** Whether a row of text with a control beside it has stacked: once Android breaks a word of the text
 * (a large phone font), the control goes under it. Remembered per text, so the row does not flip back
 * and forth once it has stacked; a new text starts side by side again. `stack` stacks it for a reason of
 * the caller's own, such as too many lines. */
export const useStacked = (text: string) => {
  const [stackedText, setStackedText] = useState<string | null>(null);
  const stacked = stackedText === text;
  const stack = () => {
    if (!stacked) setStackedText(text);
  };
  const onTextLayout = (event: TextLayoutEvent) => {
    if (hasBrokenWord(event)) stack();
  };
  return { stacked, stack, onTextLayout };
};
