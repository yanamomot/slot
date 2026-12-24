import type { Appointment, ClockTime, Service } from '@/data/types';
import { addDaysToKey, dayKeyOf, formatAt, formatDayAccusative, formatTime, type DayKey } from '@/format/date';
import { lowerFirst } from '@/format/text';

import { addMinutesToClock, freeTimes, nearestFree, type ClockSpan, type ScheduleData, type Slot } from './slots';

// What step 3 shows for one procedure on the day being looked at (2.4, 2.5, 4.3).

/** A procedure of this booking with the time picked for it. */
export type PickedProcedure = { service: Service; slot: Slot };

/** The card over the free times: the first free time, or the first one after the previous procedure. */
export type Suggestion = { kind: 'nearest' | 'after'; slot: Slot };

export type TimeStepView =
  /** The room has no working hours at all (08-messages). */
  | { kind: 'no_hours' }
  /** free is empty on a full day (4.3); the suggestion then looks from the next day on. */
  | { kind: 'times'; free: ClockTime[]; suggestion: Suggestion | null };

const spanOf = ({ service, slot }: PickedProcedure): ClockSpan => ({
  start: slot.time,
  end: addMinutesToClock(slot.time, service.durationMin),
});

export const timeStepView = (
  data: ScheduleData,
  service: Service,
  day: DayKey,
  now: string,
  /** The other procedures of this patient already given a time: a person is in one room at a time. */
  others: readonly PickedProcedure[],
  /** The procedure just before this one, for "Зручно — одразу після…". */
  previous: PickedProcedure | undefined,
): TimeStepView => {
  if (!data.workingHours.some(({ roomId }) => roomId === service.roomId)) return { kind: 'no_hours' };

  const busyOn = (on: DayKey) => others.filter(({ slot }) => slot.day === on).map(spanOf);
  const free = freeTimes(data, service.roomId, day, service.durationMin, now, busyOn(day));

  if (previous && previous.slot.day === day) {
    const end = spanOf(previous).end;
    const time = free.find((candidate) => candidate >= end);
    if (time !== undefined)
      return { kind: 'times', free, suggestion: { kind: 'after', slot: { day, time } } };
  }
  // On a full day the nearest free time is looked for after it, otherwise from now on.
  const from = free.length === 0 ? addDaysToKey(day, 1) : dayKeyOf(now);
  const slot = nearestFree(data, service.roomId, service.durationMin, from, now, busyOn);
  return { kind: 'times', free, suggestion: slot && { kind: 'nearest', slot } };
};

/** Visits of the patient to the same procedure that day, in time order: a possible repeat (2.4). */
export const repeatsOf = (
  appointments: readonly Appointment[],
  patientId: string,
  serviceId: string,
  day: DayKey,
): Appointment[] =>
  appointments
    .filter(
      (item) =>
        item.patientId === patientId &&
        item.serviceId === serviceId &&
        item.status === 'active' &&
        dayKeyOf(item.startsAt) === day,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

/** "о 08:00", "о 08:00 і об 11:00", "о 08:00, о 09:00 і об 11:00" */
const listTimes = (visits: readonly Appointment[]): string => {
  const times = visits.map((visit) => formatAt(formatTime(visit.startsAt)));
  const last = times.pop();
  if (last === undefined) {
    throw new Error('No visits to list');
  }
  return times.length > 0 ? `${times.join(', ')} і ${last}` : last;
};

/**
 * The repeat warning, with no word that needs the patient's gender (the data has none) or a case of
 * the service name (it is stored as typed): "Коваль Ірина вже має запис на сьогодні" (or "на четвер,
 * 17 грудня") + ": гастроскопія о 08:00 і об 11:00. Перевірте, чи це не повтор."
 */
export const repeatWarning = (
  patientName: string,
  service: Service,
  day: DayKey,
  today: DayKey,
  visits: readonly Appointment[],
): { lead: string; rest: string } => ({
  lead: `${patientName} вже має запис на ${day === today ? 'сьогодні' : formatDayAccusative(day)}`,
  rest: `: ${lowerFirst(service.name)} ${listTimes(visits)}. Перевірте, чи це не повтор.`,
});
