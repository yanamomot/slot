import { HOURS_PER_DAY, MINUTES_PER_HOUR } from './date';
import { onlyDigits } from './text';

// A wall-clock time typed by hand, "09:30": four digits, the colon put in by the app.

const CLOCK_MASK = '__:__';
const HOUR_DIGITS = 2;
const CLOCK_DIGITS = 4;
// An hour that starts with this digit or a higher one has one digit only: "9" is 09.
const ONE_DIGIT_HOUR_FROM = 3;

/** What the time field shows while typing: "9" grows into "09:", "093" into "09:3". `before` is what
 * it showed, so a backspace over the colon takes the hour's last digit with it. */
export const typeClock = (input: string, before = ''): string => {
  let digits = onlyDigits(input);
  if (before.endsWith(':') && input === before.slice(0, -1)) digits = digits.slice(0, -1);
  if (digits.length === 1 && Number(digits) >= ONE_DIGIT_HOUR_FROM) digits = `0${digits}`;
  digits = digits.slice(0, CLOCK_DIGITS);
  return digits.length < HOUR_DIGITS ? digits : `${digits.slice(0, HOUR_DIGITS)}:${digits.slice(HOUR_DIGITS)}`;
};

/** "HH:MM" when the text is a whole time that exists, null otherwise ("09:3", "24:00", "12:60"). */
export const readClock = (text: string): string | null => {
  const match = /^(\d\d):(\d\d)$/.exec(text);
  if (!match) return null;
  return Number(match[1]) < HOURS_PER_DAY && Number(match[2]) < MINUTES_PER_HOUR ? text : null;
};

/** The rest of "__:__" after what is typed. */
export const clockMaskRest = (text: string): string => CLOCK_MASK.slice(text.length);
