import InputFilter from '@modules/input-filter/src/InputFilterModule';
import type { TextInputFocusEvent } from 'react-native';

/** The keys of a phone field and of a field of whole numbers or times. */
export const PHONE_KEYS = '0123456789+';
export const DIGIT_KEYS = '0123456789';

/**
 * Lets the focused text input take only `allowed` keys, filtered natively before a key is drawn: a
 * controlled input would show a dash for a moment and only then drop it. Called from the input's focus:
 * the native field surely exists then (right after a mount it may not yet), and a focus always comes
 * before the first key.
 */
export const allowKeys = (event: TextInputFocusEvent, allowed: string) => {
  InputFilter.allowOnly(event.nativeEvent.target, allowed).catch((error: unknown) => {
    // The field still works and JavaScript still tidies what she types, so only Sentry hears of it.
    console.error('Could not filter the keys of a field', error);
  });
};
