import type { TextLayoutEvent } from 'react-native';

// A wrapped line that ends with a letter or a digit was cut inside a word or a time ("Костянтинопольсь" /
// "ка", "08:0" / "0–14:00"): Android leaves the space or the dash at the end of a line it wraps between words.
const ENDS_INSIDE_WORD = /[\p{L}\p{N}]$/u;

/** Whether Android had to break a word of this text across lines because its box is too narrow. */
export const hasBrokenWord = ({ nativeEvent }: TextLayoutEvent): boolean =>
  nativeEvent.lines.slice(0, -1).some((line) => ENDS_INSIDE_WORD.test(line.text));
