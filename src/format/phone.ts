import { parsePhoneNumberFromString } from 'libphonenumber-js';

import { NBSP, onlyDigits } from './text';

// Phones are stored in E.164 ("+380990000013") and shown the familiar way ("099 000 00 13").
// A Ukrainian number is typed with its leading 0 (10 digits); one that starts with "+" may be any
// valid international number. The default ("min") metadata of libphonenumber-js checks the length.

const UA_PREFIX = '+380';
const UA_DIGITS = 10;
// Groups of a Ukrainian number as people write it: 099 000 00 13.
const UA_GROUPS = [3, 3, 2, 2] as const;

export type PhoneCheck =
  | { ok: true; e164: string }
  | { ok: false; problem: 'empty' | 'ukrainian_length' | 'ukrainian_start' | 'international' };

const group = (digits: string, separator: string): string => {
  const parts: string[] = [];
  let start = 0;
  for (const length of UA_GROUPS) {
    const part = digits.slice(start, start + length);
    if (part === '') break;
    parts.push(part);
    start += length;
  }
  return parts.join(separator);
};

/** The national digits of a Ukrainian number: contacts and messages often keep it as 380… without the plus. */
const nationalDigits = (digits: string): string =>
  digits.startsWith('380') && digits.length === UA_DIGITS + 2 ? digits.slice(2) : digits;

/** Reads a number typed by hand, picked from contacts or taken from a call. */
export const checkPhone = (input: string): PhoneCheck => {
  const text = input.trim();
  if (text === '') return { ok: false, problem: 'empty' };
  if (text.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(text);
    return parsed?.isValid() ? { ok: true, e164: parsed.number } : { ok: false, problem: 'international' };
  }
  const national = nationalDigits(onlyDigits(text));
  if (national.length !== UA_DIGITS) return { ok: false, problem: 'ukrainian_length' };
  if (!national.startsWith('0')) return { ok: false, problem: 'ukrainian_start' };
  return { ok: true, e164: `${UA_PREFIX}${national.slice(1)}` };
};

/** "099 000 00 13" for a Ukrainian number, the international form for any other; never split across lines. */
export const formatPhone = (e164: string): string => {
  if (e164.startsWith(UA_PREFIX) && e164.length === UA_PREFIX.length + UA_DIGITS - 1) {
    return group(`0${e164.slice(UA_PREFIX.length)}`, NBSP);
  }
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) {
    // The number itself stays out: the message goes to Sentry.
    throw new Error('Not a phone number in E.164');
  }
  return parsed.formatInternational().replaceAll(' ', NBSP);
};

/** What the number field shows while typing: "099 000 0" grows into "099 000 00 13". */
export const typePhone = (input: string): string => {
  if (input.trimStart().startsWith('+')) return `+${onlyDigits(input)}`;
  // A pasted 380… number would otherwise lose its last digits.
  return group(nationalDigits(onlyDigits(input)).slice(0, UA_DIGITS), ' ');
};

// The longest number E.164 allows, without its plus.
const E164_MAX_DIGITS = 15;
// What is left to type of a Ukrainian number, shown in the field while she types.
const UA_MASK = group(`0${'_'.repeat(UA_DIGITS - 1)}`, ' ');
// An empty field takes a whole number pasted in any form ("+380 (99) 000-00-13"); typing then groups it.
const PASTED_MAX_LENGTH = 32;

/**
 * How long the number field may grow: the field stops at a whole number itself, so an extra digit is
 * never drawn and then taken away. A longer number the app put in is never cut.
 */
export const phoneMaxLength = (text: string): number => {
  if (text === '') return PASTED_MAX_LENGTH;
  const limit = text.startsWith('+') ? E164_MAX_DIGITS + 1 : UA_MASK.length;
  return Math.max(limit, text.length);
};

/** The rest of "0__ ___ __ __" after what is typed; nothing for a foreign number, which has no one shape. */
export const phoneMaskRest = (text: string): string => (text.startsWith('+') ? '' : UA_MASK.slice(text.length));

// An example number never breaks across lines.
const UA_EXAMPLE = '067 123 45 67'.replaceAll(' ', NBSP);
const FOREIGN_EXAMPLE = '+48 512 345 678'.replaceAll(' ', NBSP);

const PROBLEM_TEXT: Record<Exclude<PhoneCheck, { ok: true }>['problem'], string> = {
  empty: `У номері має бути 10 цифр, наприклад ${UA_EXAMPLE}`,
  ukrainian_length: `У номері має бути 10 цифр, наприклад ${UA_EXAMPLE}`,
  ukrainian_start: `Український номер починається з 0, наприклад ${UA_EXAMPLE}`,
  international: `Перевірте номер. Іноземний номер вводьте повністю, з кодом країни, наприклад ${FOREIGN_EXAMPLE}`,
};

/** What to tell her about a number that did not pass checkPhone (3.4, 6.3). */
export const phoneProblemText = (check: Exclude<PhoneCheck, { ok: true }>): string => PROBLEM_TEXT[check.problem];
