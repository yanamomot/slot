import {
  addMinutesToClock,
  freeTimes,
  nearestFree,
  noFreeReason,
  patientVisitsOf,
  spanOfVisit,
  type ClockSpan,
  type NoFreeReason,
  type ScheduleData,
  type Slot,
} from '@/data/slots';
import type { Appointment, ClockTime, Service } from '@/data/types';
import { appointmentsOfDay } from '@/data/visit';
import {
  addDaysToKey,
  dayKeyOf,
  formatAt,
  formatDayAccusative,
  formatShortDate,
  formatTime,
  type DayKey,
} from '@/format/date';
import { joinWithDots, lowerFirst } from '@/format/text';

// What step 3 shows for one procedure on the day being looked at (2.4, 2.5, 4.3).

/** A procedure of this booking with the time picked for it. */
export type PickedProcedure = { service: Service; slot: Slot };

/** The card over the free times: the first free time, or the first one after the previous procedure. */
export type Suggestion = { kind: 'nearest' | 'after'; slot: Slot };

export type TimeStepView =
  /** The room has no working hours at all (08-messages). */
  | { kind: 'no_hours' }
  /** free is empty on a full day (4.3), noFree then says why; the suggestion looks from the next day on. */
  | { kind: 'times'; free: ClockTime[]; suggestion: Suggestion | null; noFree: NoFreeReason | null };

const spanOf = ({ service, slot }: PickedProcedure): ClockSpan => ({
  start: slot.time,
  end: addMinutesToClock(slot.time, service.durationMin),
});

export const timeStepView = (
  data: ScheduleData,
  service: Service,
  day: DayKey,
  now: string,
  /** The patient already in the records, if any: their saved visits keep the time busy. */
  patientId: string | null,
  /** The other procedures of this patient already given a time: a person is in one room at a time. */
  others: readonly PickedProcedure[],
  /** The procedure just before this one, for "Зручно — одразу після…". */
  previous: PickedProcedure | undefined,
): TimeStepView => {
  if (!data.workingHours.some(({ roomId }) => roomId === service.roomId)) return { kind: 'no_hours' };

  const busyOn = (on: DayKey) => [
    ...others.filter(({ slot }) => slot.day === on).map(spanOf),
    ...(patientId === null ? [] : patientVisitsOf(data.appointments, patientId, on).map(spanOfVisit)),
  ];
  const free = freeTimes(data, service.roomId, day, service.durationMin, now, busyOn(day));
  const noFree =
    free.length > 0 ? null : noFreeReason(data, service.roomId, day, service.durationMin, now, busyOn(day));

  if (previous && previous.slot.day === day) {
    const end = spanOf(previous).end;
    const time = free.find((candidate) => candidate >= end);
    if (time !== undefined) return { kind: 'times', free, suggestion: { kind: 'after', slot: { day, time } }, noFree };
  }
  // On a full day the nearest free time is looked for after it, otherwise from now on.
  const from = free.length === 0 ? addDaysToKey(day, 1) : dayKeyOf(now);
  const slot = nearestFree(data, service.roomId, service.durationMin, from, now, busyOn);
  return { kind: 'times', free, suggestion: slot && { kind: 'nearest', slot }, noFree };
};

/** Visits of the patient to the same procedure that day, in time order: a possible repeat (2.4). */
export const repeatsOf = (
  appointments: readonly Appointment[],
  patientId: string,
  serviceId: string,
  day: DayKey,
): Appointment[] =>
  appointmentsOfDay(appointments, day)
    .filter((item) => item.patientId === patientId && item.serviceId === serviceId && item.status === 'active')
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

/** Whether two picks are the same day and time. */
export const sameSlot = (a: Slot | null, b: Slot | null): boolean =>
  a !== null && b !== null && a.day === b.day && a.time === b.time;

// "після першої послуги": the number, not the name, so the service name needs no case.
const ORDINALS_GENITIVE = ['першої', 'другої', 'третьої', 'четвертої', 'п’ятої', 'шостої', 'сьомої', 'восьмої'];

/** The value of a "Найближче вільне" card, "Сьогодні об 11:00" or "Пт, 2 січня о 09:00". */
export const nearestText = ({ day, time }: Slot, today: DayKey): string =>
  `${day === today ? 'Сьогодні' : formatShortDate(day)} ${formatAt(time)}`;

/** The words of the suggestion card: what it offers and when. */
export const suggestionText = (
  suggestion: Suggestion,
  today: DayKey,
  index: number,
): { label: string; value: string } => {
  if (suggestion.kind === 'after') {
    const ordinal = ORDINALS_GENITIVE[index - 1];
    if (!ordinal) {
      throw new Error(`No ordinal for procedure ${index}`);
    }
    return { label: `Найближче після ${ordinal} послуги`, value: suggestion.slot.time };
  }
  return { label: 'Найближче вільне', value: nearestText(suggestion.slot, today) };
};

/** The last button of step 3: "Записати", "Записати обидві", "Записати всі". */
export const finishLabel = (count: number): string =>
  count === 1 ? 'Записати' : count === 2 ? 'Записати обидві' : 'Записати всі';

/** The main button of "Час вручну" in a booking: it books on the last service and only goes on to the
 * next one before that ("12:00 · Далі — Колоноскопія"), as step 3 does. */
export const manualSaveLabel = (start: ClockTime, nextName: string | undefined): string =>
  nextName === undefined ? `Записати на ${start}` : joinWithDots(start, `Далі — ${nextName}`);

/** The free times of the day shown, with her chosen time among them even when it is not on the grid
 * (set by hand, 4.4). */
export const shownTimes = (view: TimeStepView, chosen: Slot | null): ClockTime[] => {
  if (view.kind !== 'times') return [];
  return chosen && !view.free.includes(chosen.time) ? [...view.free, chosen.time].sort() : view.free;
};
