import { NEAREST_FREE_SEARCH_DAYS } from '@/config';
import {
  addDaysToKey,
  dayKeyOf,
  DAYS_PER_WEEK,
  formatTime,
  HOURS_PER_DAY,
  isoWeekdayOf,
  MINUTES_PER_HOUR,
  momentOf,
  type DayKey,
} from '@/format/date';

import type { Appointment, ClockTime, Closure, DailyBreak, WorkingHours } from './types';
import { appointmentsOfDay } from './visit';

// Free time of a room (specification, "Правила розкладу"): working hours minus the daily break,
// the closures and the room's active visits. There is no grid: from the opening and from the end of every busy span,
// times step by exactly the length of the procedure while it fits before the next busy span.

export type ScheduleData = {
  workingHours: readonly WorkingHours[];
  dailyBreaks: readonly DailyBreak[];
  appointments: readonly Appointment[];
  closures: readonly Closure[];
};

/** A span of one day by wall-clock times; also the other procedures of the same patient. */
export type ClockSpan = { start: ClockTime; end: ClockTime };

/** A span of one day in minutes from its start. */
export type Span = { start: number; end: number };

export type Slot = { day: DayKey; time: ClockTime };

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Whether text from outside (a link's parameter) is a time of day, "HH:MM". */
export const isClockTime = (value: string): value is ClockTime => CLOCK_TIME.test(value);

export const minutesOf = (time: ClockTime): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
};

const clockOf = (minutes: number): ClockTime =>
  `${String(Math.floor(minutes / MINUTES_PER_HOUR)).padStart(2, '0')}:${String(minutes % MINUTES_PER_HOUR).padStart(2, '0')}`;

export const addMinutesToClock = (time: ClockTime, minutes: number): ClockTime => clockOf(minutesOf(time) + minutes);

/** The time moved up to the next mark of a step of minutes (09:37 → 09:40 for 5), but never past the
 * day's last mark, for the time wheels that only hold such marks. */
export const ceilToStep = (time: ClockTime, step: number): ClockTime => {
  const lastMark = HOURS_PER_DAY * MINUTES_PER_HOUR - step;
  return clockOf(Math.min(Math.ceil(minutesOf(time) / step) * step, lastMark));
};

/** The closures of a room (its own and those of all rooms) on a day. */
export const closuresOf = (data: Pick<ScheduleData, 'closures'>, roomId: string, day: DayKey): Closure[] =>
  data.closures.filter(
    (closure) =>
      (closure.roomId === null || closure.roomId === roomId) &&
      (closure.kind === 'days' ? closure.from <= day && day <= closure.to : closure.day === day),
  );

/** The hours a room works on a day; none on its day off or on a day closed whole. */
export const hoursOf = (data: ScheduleData, roomId: string, day: DayKey): WorkingHours | undefined =>
  closuresOf(data, roomId, day).some(({ kind }) => kind === 'days')
    ? undefined
    : data.workingHours.find((hours) => hours.roomId === roomId && hours.weekday === isoWeekdayOf(day));

/** The breaks of a room on the weekday of a day. */
export const breaksOf = (data: Pick<ScheduleData, 'dailyBreaks'>, roomId: string, day: DayKey): DailyBreak[] =>
  data.dailyBreaks.filter((item) => item.roomId === roomId && item.weekday === isoWeekdayOf(day));

/** The time a visit takes on its day. */
export const spanOfVisit = (appointment: Appointment): ClockSpan => {
  const start = formatTime(appointment.startsAt);
  return { start, end: addMinutesToClock(start, appointment.durationMin) };
};

/** The time a visit takes on its day, in minutes. */
export const minuteSpanOfVisit = (appointment: Appointment): Span => toSpan(spanOfVisit(appointment));

/** The active visits of one person on a day, in any room: a person is in one room at a time. */
export const patientVisitsOf = (appointments: readonly Appointment[], patientId: string, day: DayKey): Appointment[] =>
  appointmentsOfDay(appointments, day).filter((item) => item.patientId === patientId && item.status === 'active');

/** The breaks, the closed time and the active visits of a room on a day, as wall-clock spans. */
export const busyOf = (
  data: ScheduleData,
  roomId: string,
  day: DayKey,
): (ClockSpan & { appointment?: Appointment })[] => [
  ...breaksOf(data, roomId, day).map(({ start, end }) => ({ start, end })),
  ...closuresOf(data, roomId, day).flatMap((closure) =>
    closure.kind === 'time' ? [{ start: closure.start, end: closure.end }] : [],
  ),
  ...appointmentsOfDay(data.appointments, day)
    .filter((item) => item.roomId === roomId && item.status === 'active')
    .map((appointment) => ({ ...spanOfVisit(appointment), appointment })),
];

/** Whether two spans share any time, in minutes or by clock; touching ends do not count. */
export const overlaps = <Time extends number | ClockTime>(
  a: { start: Time; end: Time },
  b: { start: Time; end: Time },
): boolean => a.start < b.end && b.start < a.end;

/** A wall-clock span in minutes. */
export const toSpan = ({ start, end }: ClockSpan): Span => ({ start: minutesOf(start), end: minutesOf(end) });

/** Every start time of a procedure that the room's day has room for, gone by or not. */
const fittingTimes = (
  data: ScheduleData,
  roomId: string,
  day: DayKey,
  durationMin: number,
  patientBusy: readonly ClockSpan[] = [],
): ClockTime[] => {
  const hours = hoursOf(data, roomId, day);
  if (!hours) return [];
  const open = minutesOf(hours.start);
  const close = minutesOf(hours.end);
  const busy = [...busyOf(data, roomId, day), ...patientBusy].map(toSpan);
  const anchors = [open, ...busy.map(({ end }) => end)].filter((anchor) => anchor >= open && anchor < close);

  const starts = new Set<number>();
  for (const anchor of anchors) {
    for (let start = anchor; start + durationMin <= close; start += durationMin) {
      const candidate = { start, end: start + durationMin };
      if (busy.some((span) => overlaps(span, candidate))) break;
      starts.add(start);
    }
  }
  return [...starts].sort((a, b) => a - b).map(clockOf);
};

/** Every free start time of a procedure in a room on a day, later than now. */
export const freeTimes = (
  data: ScheduleData,
  roomId: string,
  day: DayKey,
  durationMin: number,
  now: string,
  patientBusy: readonly ClockSpan[] = [],
): ClockTime[] => {
  const nowMs = new Date(now).getTime();
  return fittingTimes(data, roomId, day, durationMin, patientBusy).filter(
    (time) => momentOf(day, time).getTime() > nowMs,
  );
};

/** `blocked`: time closed by hand leaves no room on a working day, whatever is booked. `patient_busy`: the
 * room has free time, but the patient is on other visits (or earlier services of this booking) then. */
export type NoFreeReason = 'closed' | 'too_long' | 'blocked' | 'patient_busy' | 'passed' | 'full';

/** Why a day with no free time (`freeTimes` gave none) has none, so she is not sent to look for visits
 * that are not there. */
export const noFreeReason = (
  data: ScheduleData,
  roomId: string,
  day: DayKey,
  durationMin: number,
  now: string,
  patientBusy: readonly ClockSpan[] = [],
): NoFreeReason => {
  if (!hoursOf(data, roomId, day)) return 'closed';
  const emptyDay = { ...data, appointments: [], closures: [] };
  if (fittingTimes(emptyDay, roomId, day, durationMin).length === 0) return 'too_long';
  if (fittingTimes({ ...data, appointments: [] }, roomId, day, durationMin).length === 0) return 'blocked';
  if (patientBusy.length > 0 && freeTimes(data, roomId, day, durationMin, now).length > 0) return 'patient_busy';
  // A time that fits and is still not offered today has gone by.
  const passed = day === dayKeyOf(now) && fittingTimes(data, roomId, day, durationMin).length > 0;
  return passed ? 'passed' : 'full';
};

/** The first free time from a day on; null when no working day of the room is long enough. A caller that
 * searches many times passes `visitsOn` with the visits of one day, so a search does not go through
 * all of them on every day it walks. */
export const nearestFree = (
  data: ScheduleData,
  roomId: string,
  durationMin: number,
  fromDay: DayKey,
  now: string,
  patientBusyOn: (day: DayKey) => readonly ClockSpan[] = () => [],
  visitsOn: (day: DayKey) => readonly Appointment[] = () => data.appointments,
): Slot | null => {
  // Longer than every working day of the room, its breaks counted: walking the calendar would find nothing.
  // A week from the first day holds each weekday once, judged empty, as `too_long` judges one day.
  const emptyWeek = { ...data, appointments: [], closures: [] };
  const fits = Array.from({ length: DAYS_PER_WEEK }, (_, offset) => addDaysToKey(fromDay, offset)).some(
    (day) => fittingTimes(emptyWeek, roomId, day, durationMin).length > 0,
  );
  if (!fits) return null;
  for (let offset = 0; offset < NEAREST_FREE_SEARCH_DAYS; offset += 1) {
    const day = addDaysToKey(fromDay, offset);
    // A day off or closed whole: nothing to gather for it.
    if (!hoursOf(data, roomId, day)) continue;
    const schedule = { ...data, appointments: visitsOn(day) };
    const [time] = freeTimes(schedule, roomId, day, durationMin, now, patientBusyOn(day));
    if (time !== undefined) return { day, time };
  }
  return null;
};

/** The visits of a room that a span of a day would overlap ("Інший час вручну", 4.2). */
export const overlapsWith = (data: ScheduleData, roomId: string, day: DayKey, span: ClockSpan): Appointment[] => {
  return busyOf(data, roomId, day)
    .filter((item) => overlaps(item, span))
    .flatMap(({ appointment }) => (appointment ? [appointment] : []));
};
