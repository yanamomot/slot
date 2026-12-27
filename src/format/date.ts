import { TZDate, tz } from '@date-fns/tz';
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfWeek,
} from 'date-fns';
import { uk } from 'date-fns/locale';

import { CLINIC_TIME_ZONE } from '@/config';

import { NBSP } from './text';

// Dates as the clinic sees them: every calendar day and time is taken in the clinic's time zone,
// whatever zone the phone is set to.

/** A calendar day in the clinic's zone, "YYYY-MM-DD"; also used as the day route parameter. */
export type DayKey = string;
/** A calendar month, "YYYY-MM". */
export type MonthKey = string;

const inClinic = tz(CLINIC_TIME_ZONE);
export const MS_PER_SECOND = 1000;
export const SECONDS_PER_MINUTE = 60;
export const MS_PER_MINUTE = SECONDS_PER_MINUTE * MS_PER_SECOND;
export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
export const DAYS_PER_WEEK = 7;
// A no-break space keeps a number on one line with its word ("18 грудня", "45 хв"), like &nbsp; on the web.
// Quoted for date-fns, which reads unquoted letters as tokens.
const DAY_MONTH = `d'${NBSP}'MMMM`;
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Midnight of the day in the clinic's zone. */
const startOfDayKey = (key: DayKey): TZDate => {
  const match = DAY_KEY.exec(key);
  if (!match) {
    throw new Error(`Expected a day as YYYY-MM-DD, got "${key}"`);
  }
  const [, year, month, day] = match;
  return new TZDate(Number(year), Number(month) - 1, Number(day), CLINIC_TIME_ZONE);
};

const CLOCK_TIME = /^(\d{2}):(\d{2})$/;

/** The moment of a wall-clock time ("HH:MM") on a day, in the clinic's zone. */
export const momentOf = (key: DayKey, time: string): Date => {
  const match = CLOCK_TIME.exec(time);
  if (!match) {
    throw new Error(`Expected a time as HH:MM, got "${time}"`);
  }
  const [, hours, minutes] = match;
  const day = startOfDayKey(key);
  return new TZDate(day.getFullYear(), day.getMonth(), day.getDate(), Number(hours), Number(minutes), CLINIC_TIME_ZONE);
};

/** "2026-12-15T11:00:00+02:00": how a visit's start is stored, with the clinic's offset of that day. */
export const isoAt = (key: DayKey, time: string): string =>
  format(momentOf(key, time), "yyyy-MM-dd'T'HH:mm:ssXXX", { in: inClinic });

/** Any moment as the phone stores it, in the clinic's zone with its offset (the form of `isoAt`), so
 * stored moments compare as text: the cloud gives them in UTC. */
export const clinicIso = (moment: Date | string): string =>
  format(moment, "yyyy-MM-dd'T'HH:mm:ssXXX", { in: inClinic });

// The round trip rejects days that do not exist: "2026-02-31" would roll over to 3 March.
export const isDayKey = (value: string): value is DayKey =>
  DAY_KEY.test(value) && dayKeyOf(startOfDayKey(value)) === value;

/** The clinic's calendar day of a moment. */
export const dayKeyOf = (moment: Date | string): DayKey => format(moment, 'yyyy-MM-dd', { in: inClinic });

export const monthKeyOf = (key: DayKey): MonthKey => key.slice(0, 7);

export const addDaysToKey = (key: DayKey, days: number): DayKey => dayKeyOf(addDays(startOfDayKey(key), days));

/** How many calendar days lie from one day to another: 1 from Monday to Tuesday, -1 back. */
export const daysBetweenKeys = (from: DayKey, to: DayKey): number =>
  differenceInCalendarDays(startOfDayKey(to), startOfDayKey(from), { in: inClinic });

/** A moment some days later (or earlier) at the same wall-clock time in the clinic's zone, also across a
 * change of summer time. */
export const addDaysToMoment = (moment: string, days: number): string =>
  clinicIso(addDays(moment, days, { in: inClinic }));

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export const isoWeekdayOf = (key: DayKey): number => Number(format(startOfDayKey(key), 'i'));

/** "Вівторок, 15 грудня" */
export const formatDayTitle = (key: DayKey): string =>
  capitalize(format(startOfDayKey(key), `cccc, ${DAY_MONTH}`, { locale: uk }));

/** "Пн, 14 грудня" */
export const formatShortDate = (key: DayKey): string =>
  capitalize(format(startOfDayKey(key), `cccccc, ${DAY_MONTH}`, { locale: uk }));

/** "Пн" */
export const formatWeekdayShort = (key: DayKey): string =>
  capitalize(format(startOfDayKey(key), 'cccccc', { locale: uk }));

export const formatDayOfMonth = (key: DayKey): string => format(startOfDayKey(key), 'd');

/** "вівторок" */
export const formatWeekday = (key: DayKey): string => format(startOfDayKey(key), 'cccc', { locale: uk });

/** "14 грудня" */
export const formatDayMonth = (key: DayKey): string => format(startOfDayKey(key), DAY_MONTH, { locale: uk });

/** "10:00" in the clinic's zone. */
export const formatTime = (moment: Date | string): string => format(moment, 'HH:mm', { in: inClinic });

/** The seven days of the week (Monday first) that hold the day. */
export const weekOf = (key: DayKey): DayKey[] =>
  eachDayOfInterval(
    {
      start: startOfWeek(startOfDayKey(key), { weekStartsOn: 1 }),
      end: endOfWeek(startOfDayKey(key), { weekStartsOn: 1 }),
    },
    { in: inClinic },
  ).map(dayKeyOf);

/** "14 – 20 грудня", or "28 грудня – 3 січня" across two months. */
export const formatWeekRange = (week: readonly DayKey[]): string => {
  const first = week[0];
  const last = week[week.length - 1];
  if (first === undefined || last === undefined) {
    throw new Error('A week needs at least one day');
  }
  return monthKeyOf(first) === monthKeyOf(last)
    ? `${formatDayOfMonth(first)}${NBSP}– ${formatDayMonth(last)}`
    : `${formatDayMonth(first)}${NBSP}– ${formatDayMonth(last)}`;
};

/** "Грудень 2026" */
export const formatMonthTitle = (month: MonthKey): string =>
  capitalize(format(startOfDayKey(`${month}-01`), 'LLLL yyyy', { locale: uk }));

export const addMonthsToKey = (month: MonthKey, months: number): MonthKey =>
  monthKeyOf(dayKeyOf(addMonths(startOfDayKey(`${month}-01`), months)));

/** The month as rows of seven, Monday first; days outside the month are null. */
export const monthGrid = (month: MonthKey): (DayKey | null)[][] => {
  const first = startOfDayKey(`${month}-01`);
  const days = eachDayOfInterval(
    {
      start: startOfWeek(first, { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(first), { weekStartsOn: 1 }),
    },
    { in: inClinic },
  ).map((day) => {
    const key = dayKeyOf(day);
    return monthKeyOf(key) === month ? key : null;
  });
  const weeks: (DayKey | null)[][] = [];
  for (let index = 0; index < days.length; index += DAYS_PER_WEEK) {
    weeks.push(days.slice(index, index + DAYS_PER_WEEK));
  }
  return weeks;
};

/** Whole minutes between two moments. */
export const minutesBetween = (from: Date | string, to: Date | string): number =>
  Math.round((new Date(to).getTime() - new Date(from).getTime()) / MS_PER_MINUTE);

// "об" before the hours read with a vowel (одній, одинадцятій), "о" before the rest.
const HOURS_WITH_OB = new Set(['01', '11']);

/** "об 11:00", "о 09:40", the preposition never left alone at the end of a line. */
export const formatAt = (time: string): string => `${HOURS_WITH_OB.has(time.slice(0, 2)) ? 'об' : 'о'}${NBSP}${time}`;

/** "45 хв" with the number and the unit never split across lines. */
export const formatMinutes = (minutes: number): string => `${minutes}${NBSP}хв`;

/** "1 год 15 хв", "45 хв", "2 год", each number kept on one line with its unit. */
export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) return formatMinutes(rest);
  const hoursText = `${hours}${NBSP}год`;
  return rest === 0 ? hoursText : `${hoursText} ${formatMinutes(rest)}`;
};

// The locale has no accusative weekdays ("на п’ятницю"), so they are listed here, Monday first.
const WEEKDAYS_ACCUSATIVE = ['понеділок', 'вівторок', 'середу', 'четвер', 'п’ятницю', 'суботу', 'неділю'] as const;

/** "п’ятницю", as in "чекаємо вас у п’ятницю" */
export const formatWeekdayAccusative = (key: DayKey): string => {
  const weekday = WEEKDAYS_ACCUSATIVE[isoWeekdayOf(key) - 1];
  if (weekday === undefined) {
    throw new Error(`No weekday for "${key}"`);
  }
  return weekday;
};

/** "п’ятницю, 18 грудня", as in "записати когось на п’ятницю" */
export const formatDayAccusative = (key: DayKey): string => `${formatWeekdayAccusative(key)}, ${formatDayMonth(key)}`;
