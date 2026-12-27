import type { ActiveCall, CallKind, CallLogEntry } from '@/data/types';
import {
  addDaysToKey,
  dayKeyOf,
  formatAt,
  formatShortDate,
  formatTime,
  MS_PER_SECOND,
  SECONDS_PER_MINUTE,
} from '@/format/date';
import { joinWithDots } from '@/format/text';

// Texts of the call log (3.1) and of the banner over step 1 that says where the number came from.

const KIND_LABEL: Record<CallKind, string> = {
  incoming: 'Вхідний',
  outgoing: 'Вихідний',
  missed: 'Пропущений',
};

const pad = (value: number): string => String(value).padStart(2, '0');

/** "01:24": how long the call on the line has lasted. */
export const formatCallDuration = (call: ActiveCall, now: string): string => {
  const seconds = Math.max(
    0,
    Math.floor((new Date(now).getTime() - new Date(call.startedAt).getTime()) / MS_PER_SECOND),
  );
  return `${pad(Math.floor(seconds / SECONDS_PER_MINUTE))}:${pad(seconds % SECONDS_PER_MINUTE)}`;
};

type When = { day: 'today' | 'yesterday' | 'earlier'; date: string; time: string };

const whenOf = (at: string, now: string): When => {
  const day = dayKeyOf(at);
  const today = dayKeyOf(now);
  const time = formatTime(at);
  if (day === today) return { day: 'today', date: day, time };
  if (day === addDaysToKey(today, -1)) return { day: 'yesterday', date: day, time };
  return { day: 'earlier', date: day, time };
};

/** "Пропущений · 09:52", "Вхідний · вчора 17:20" */
export const formatCallLine = (entry: CallLogEntry, now: string): string => {
  const when = whenOf(entry.at, now);
  const moment =
    when.day === 'today'
      ? when.time
      : `${when.day === 'yesterday' ? 'вчора' : formatShortDate(when.date)} ${when.time}`;
  return joinWithDots(KIND_LABEL[entry.kind], moment);
};

export type NumberBanner = { title: string; subtitle: string };

/** Banner of step 1 when the number came from the call on the line (2.2). */
export const lineBanner = (call: ActiveCall, now: string): NumberBanner => ({
  title: joinWithDots('Зараз на лінії', formatCallDuration(call, now)),
  subtitle: 'Номер узято з поточного дзвінка',
});

/** Banner of step 1 for "Записати знову" on a visit the person missed (7.2). */
export const noShowBanner = (startsAt: string, now: string): NumberBanner => {
  const when = whenOf(startsAt, now);
  const day = when.day === 'today' ? 'сьогодні' : when.day === 'yesterday' ? 'вчора' : formatShortDate(when.date);
  return { title: 'Повторний запис', subtitle: `Не прийшов ${day} ${formatAt(when.time)}` };
};

/** Banner of step 1 for "Записати знову" on a cancelled visit. */
export const cancelledBanner = (startsAt: string, now: string): NumberBanner => {
  const when = whenOf(startsAt, now);
  const day = when.day === 'today' ? 'сьогодні' : when.day === 'yesterday' ? 'вчора' : formatShortDate(when.date);
  return { title: 'Повторний запис', subtitle: `Скасований запис на ${day} ${formatAt(when.time)}` };
};

/** Banner of step 1 when the number was picked in "Останні дзвінки" (3.2, 3.3). */
export const logBanner = (entry: CallLogEntry, now: string): NumberBanner => {
  const when = whenOf(entry.at, now);
  const day = when.day === 'today' ? 'сьогодні' : when.day === 'yesterday' ? 'вчора' : formatShortDate(when.date);
  // Impersonal, because the data has no gender ("Дзвонив" would be wrong for a woman).
  const verb = entry.kind === 'outgoing' ? 'Ви дзвонили' : 'Дзвонили';
  return { title: `${verb} ${day} ${formatAt(when.time)}`, subtitle: 'Номер узято з останніх дзвінків' };
};
