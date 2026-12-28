import type { Appointment, ClinicState } from '@/data/types';
import { appointmentsOfDay, hasStarted, isOver, startOf } from '@/data/visit';
import {
  busyOf,
  closuresOf,
  hoursOf,
  minutesOf,
  minuteSpanOfVisit,
  overlaps,
  spanOfVisit,
  toSpan,
  freeTimes,
  nearestFree,
  noFreeReason,
  type ClockSpan,
  type NoFreeReason,
  type Slot,
} from '@/features/booking/slots';
import { dayKeyOf, formatTime, isoAt, momentOf, type DayKey } from '@/format/date';

// What a change of the settings does to the visits already booked (specification, "Зміни
// налаштувань, що зачіпають записи"): new hours, a closure or a longer procedure can leave visits
// outside the schedule. Those are the conflicts; each gets the nearest free time, or she cancels it.

/** What happens to one conflicting visit: a new time, or it is cancelled. "Undecided": no free time was
 * found, or (`taken`) the time she had chosen went to another visit, and she has not chosen yet; nothing
 * is saved until she does. */
export type Resolution = {
  appointmentId: string;
  action: { kind: 'move'; slot: Slot } | { kind: 'cancel' } | { kind: 'undecided'; taken?: true };
};

export const undecidedIds = (resolutions: readonly Resolution[]): string[] =>
  resolutions.filter(({ action }) => action.kind === 'undecided').map(({ appointmentId }) => appointmentId);

/** Of two visits at the same minute, the one booked first (the smaller id) keeps its place. */
const startsBefore = (a: Appointment, b: Appointment): boolean =>
  startOf(a) === startOf(b) ? a.id < b.id : startOf(a) < startOf(b);

const byStart = (a: Appointment, b: Appointment): number => (startsBefore(a, b) ? -1 : 1);

/** The active visits of today and later: earlier ones neither conflict nor take a time to come. */
const activeSinceToday = (appointments: readonly Appointment[], now: string): Appointment[] => {
  const todayMs = momentOf(dayKeyOf(now), '00:00').getTime();
  return appointments.filter((item) => item.status === 'active' && startOf(item) >= todayMs);
};

/** Active visits still to come that do not fit the schedule: outside the room's hours, in its break
 * or closed time, or overlapping a visit that starts before them. Visits are taken room by room and
 * day by day, so the schedule of each day is worked out once. */
const misfits = (state: ClinicState, now: string): Appointment[] => {
  const nowMs = new Date(now).getTime();
  const days = new Map<string, { roomId: string; day: DayKey; visits: Appointment[] }>();
  // Visits before today cannot conflict, and working out their days would take most of the time.
  for (const appointment of activeSinceToday(state.appointments, now)) {
    const day = dayKeyOf(appointment.startsAt);
    const key = `${appointment.roomId} ${day}`;
    const group = days.get(key) ?? { roomId: appointment.roomId, day, visits: [] };
    group.visits.push(appointment);
    days.set(key, group);
  }

  const found: Appointment[] = [];
  for (const { roomId, day, visits } of days.values()) {
    if (visits.every((item) => hasStarted(item, nowMs))) continue;
    const hours = hoursOf(state, roomId, day);
    const fixed = busyOf({ ...state, appointments: [] }, roomId, day).map(toSpan);
    const sorted = [...visits].sort(byStart);
    sorted.forEach((appointment, index) => {
      if (hasStarted(appointment, nowMs)) return;
      const span = minuteSpanOfVisit(appointment);
      const fits =
        hours !== undefined &&
        span.start >= minutesOf(hours.start) &&
        span.end <= minutesOf(hours.end) &&
        fixed.every((busy) => !overlaps(busy, span)) &&
        sorted.slice(0, index).every((earlier) => !overlaps(minuteSpanOfVisit(earlier), span));
      if (!fits) found.push(appointment);
    });
  }
  return found.sort(byStart);
};

/** Visits still to come inside closed time the change adds, those that did not fit the schedule before it
 * too (booked by hand outside hours or over another): their patients must hear of the closure as well. */
const inNewClosures = (before: ClinicState, after: ClinicState, now: string): Appointment[] => {
  const known = new Set(before.closures.map(({ id }) => id));
  const added = { closures: after.closures.filter(({ id }) => !known.has(id)) };
  const nowMs = new Date(now).getTime();
  return activeSinceToday(after.appointments, now).filter(
    (appointment) =>
      startOf(appointment) > nowMs &&
      closuresOf(added, appointment.roomId, dayKeyOf(appointment.startsAt)).some(
        (closure) => closure.kind === 'days' || overlaps(toSpan(closure), minuteSpanOfVisit(appointment)),
      ),
  );
};

/** The visits a change leaves outside the schedule or inside new closed time; a clash that was there
 * before it is otherwise not its doing. */
export const conflictsOf = (before: ClinicState, after: ClinicState, now: string): Appointment[] => {
  const already = new Set(misfits(before, now).map(({ id }) => id));
  const found = new Map(
    [...misfits(after, now).filter(({ id }) => !already.has(id)), ...inNewClosures(before, after, now)].map(
      (appointment) => [appointment.id, appointment],
    ),
  );
  return [...found.values()].sort(byStart);
};

const movedTo = (appointment: Appointment, slot: Slot): Appointment => ({
  ...appointment,
  startsAt: isoAt(slot.day, slot.time),
  // The old confirmation, its time and the attendance were about the old time.
  attended: null,
  reminder: null,
  reminderAt: null,
});

const without = (state: ClinicState, ids: ReadonlySet<string>): ClinicState => ({
  ...state,
  appointments: state.appointments.filter(({ id }) => !ids.has(id)),
});

/** The other visits of the same person among those of a day, which a new time must not overlap. */
const personBusy = (visitsOfDay: readonly Appointment[], appointment: Appointment): ClockSpan[] =>
  visitsOfDay
    .filter(
      (item) => item.patientId === appointment.patientId && item.id !== appointment.id && item.status === 'active',
    )
    .map(spanOfVisit);

/** Visits by the day they start on. */
const byDay = (appointments: readonly Appointment[]): Map<DayKey, Appointment[]> => {
  const days = new Map<DayKey, Appointment[]>();
  for (const appointment of appointments) addToDay(days, dayKeyOf(appointment.startsAt), appointment);
  return days;
};

const addToDay = (days: Map<DayKey, Appointment[]>, day: DayKey, appointment: Appointment): void => {
  const visits = days.get(day);
  if (visits) visits.push(appointment);
  else days.set(day, [appointment]);
};

/** The nearest free time for each conflict in time order, each one leaving room for the next; a
 * visit with no free time at all is left for her to decide, never cancelled by itself. */
export const proposeResolutions = (
  state: ClinicState,
  conflicts: readonly Appointment[],
  now: string,
): Resolution[] => {
  const today = dayKeyOf(now);
  const moving = new Set(conflicts.map(({ id }) => id));
  // Grouped once: a long closure makes the search walk many days for many visits.
  const days = byDay(activeSinceToday(state.appointments, now).filter(({ id }) => !moving.has(id)));
  const visitsOn = (day: DayKey): readonly Appointment[] => days.get(day) ?? [];
  return conflicts.map((appointment) => {
    const day = dayKeyOf(appointment.startsAt);
    const slot = nearestFree(
      state,
      appointment.roomId,
      appointment.durationMin,
      day < today ? today : day,
      now,
      (searched) => personBusy(visitsOn(searched), appointment),
      visitsOn,
    );
    if (!slot) return { appointmentId: appointment.id, action: { kind: 'undecided' } };
    addToDay(days, slot.day, movedTo(appointment, slot));
    return { appointmentId: appointment.id, action: { kind: 'move', slot } };
  });
};

/** The state after the change with every conflict moved or cancelled: what "Перенести й зберегти" saves. */
export const withResolutions = (state: ClinicState, resolutions: readonly Resolution[]): ClinicState => {
  const byId = new Map(resolutions.map((item) => [item.appointmentId, item.action]));
  return {
    ...state,
    appointments: state.appointments.map((appointment) => {
      const action = byId.get(appointment.id);
      if (!action || action.kind === 'undecided') return appointment;
      return action.kind === 'move' ? movedTo(appointment, action.slot) : { ...appointment, status: 'cancelled' };
    }),
  };
};

/** What a saved change did to a visit it moved: its time now, or that it is cancelled. */
export const outcomeOf = (appointment: Appointment): Resolution['action'] =>
  appointment.status === 'cancelled'
    ? { kind: 'cancel' }
    : { kind: 'move', slot: { day: dayKeyOf(appointment.startsAt), time: formatTime(appointment.startsAt) } };

/** The schedule a conflict's "Інший час" chooses in: everything after the change and the other
 * resolutions, without this visit and the undecided ones, which cannot stay where they are. */
export const scheduleForChoice = (
  state: ClinicState,
  resolutions: readonly Resolution[],
  appointmentId: string,
): ClinicState => without(withResolutions(state, resolutions), new Set([appointmentId, ...undecidedIds(resolutions)]));

/** Future active visits of a service or a room: what hiding it leaves in place (9.7, 10.8). */
export const comingVisits = (
  state: Pick<ClinicState, 'appointments'>,
  now: string,
  match: (appointment: Appointment) => boolean,
): Appointment[] => {
  const nowMs = new Date(now).getTime();
  return state.appointments.filter((item) => item.status === 'active' && !isOver(item, nowMs) && match(item));
};

const choiceSchedule = (
  state: ClinicState,
  resolutions: readonly Resolution[],
  appointment: Appointment,
  day: DayKey,
) => {
  const schedule = scheduleForChoice(state, resolutions, appointment.id);
  return { schedule, busy: personBusy(appointmentsOfDay(schedule.appointments, day), appointment) };
};

/** The free times "Інший час" offers one conflict on a day (9.5): the room of the visit after the
 * change and the other resolutions, clear of the person's other visits. */
export const choiceTimes = (
  state: ClinicState,
  resolutions: readonly Resolution[],
  appointment: Appointment,
  day: DayKey,
  now: string,
): string[] => {
  const { schedule, busy } = choiceSchedule(state, resolutions, appointment, day);
  return freeTimes(schedule, appointment.roomId, day, appointment.durationMin, now, busy);
};

/** Why `choiceTimes` offers no time on a day. */
export const choiceNoFreeReason = (
  state: ClinicState,
  resolutions: readonly Resolution[],
  appointment: Appointment,
  day: DayKey,
  now: string,
): NoFreeReason => {
  const { schedule, busy } = choiceSchedule(state, resolutions, appointment, day);
  return noFreeReason(schedule, appointment.roomId, day, appointment.durationMin, now, busy);
};

/** "Не скасовувати" on a visit she chose to cancel: the time it had before, if that is still free, else no
 * time yet, so she picks one; `taken` when another visit took that time meanwhile. */
export const keptAction = (
  state: ClinicState,
  resolutions: readonly Resolution[],
  appointment: Appointment,
  before: Resolution['action'],
  now: string,
): Resolution['action'] => {
  if (before.kind === 'undecided') return before;
  if (before.kind === 'cancel') return { kind: 'undecided' };
  return choiceTimes(state, resolutions, appointment, before.slot.day, now).includes(before.slot.time)
    ? before
    : { kind: 'undecided', taken: true };
};
