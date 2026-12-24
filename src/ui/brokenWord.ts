import type { TextLayoutEvent } from 'react-native';

// A wrapped line that ends with a letter was cut inside a word ("Костянтинопольсь" / "ка").
const ENDS_INSIDE_WORD = /\p{L}$/u;

/** Whether Android had to break a word of this text across lines because its box is too narrow. */
export const hasBrokenWord = ({ nativeEvent }: TextLayoutEvent): boolean =>
  nativeEvent.lines.slice(0, -1).some((line) => ENDS_INSIDE_WORD.test(line.text));
