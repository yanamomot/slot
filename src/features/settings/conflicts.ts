import type { ClinicChange } from '@/data/clinicChange';
import type { Appointment, ClinicState } from '@/data/types';
import { appointmentsOfDay, hasStarted, isOver, startOf } from '@/data/visit';
import type { PickState } from '@/features/booking/pick';
import {
  addMinutesToClock,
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
} from '@/data/slots';
import { dayKeyOf, formatTime, isoAt, momentOf, type DayKey } from '@/format/date';

// What a change of the settings does to the visits already booked (specification, "Зміни
// налаштувань, що зачіпають записи"): new hours, a closure or a longer procedure can leave visits
// outside the schedule. Those are the conflicts; each gets the nearest free time, or she cancels it.

/** A time chosen on the list that cannot be saved any more: it went by, or it is no longer free. */
export type StaleTime = { reason: Exclude<PickState, 'free'>; time: string };

/** What happens to one conflicting visit: a new time, or it is cancelled. "Undecided": no free time was
 * found, or (`stale`) the time chosen for it cannot be saved any more, or (`added`) it came onto the list
 * while the list was open, and she has not chosen yet; nothing is saved until she does. */
export type Resolution = {
  appointmentId: string;
  action: { kind: 'move'; slot: Slot } | { kind: 'cancel' } | { kind: 'undecided'; stale?: StaleTime; added?: true };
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

/** Why a visit cannot go to a time among the visits of that day, or null when it can. Any free time does,
 * not only one of the grid "Інший час" offers: the grid moves as the other choices change. */
const staleReason = (
  schedule: ClinicState,
  appointment: Appointment,
  slot: Slot,
  now: string,
): StaleTime['reason'] | null => {
  if (momentOf(slot.day, slot.time).getTime() <= new Date(now).getTime()) return 'passed';
  const hours = hoursOf(schedule, appointment.roomId, slot.day);
  const span = { start: slot.time, end: addMinutesToClock(slot.time, appointment.durationMin) };
  const busy = [...busyOf(schedule, appointment.roomId, slot.day), ...personBusy(schedule.appointments, appointment)];
  const free =
    hours !== undefined && span.start >= hours.start && span.end <= hours.end && !busy.some((b) => overlaps(b, span));
  return free ? null : 'taken';
};

/** The choices as they stand now, for a list left open while she calls: a new time that went by, or that
 * another visit or a change of the schedule took since it was chosen, is no choice any more. `state` is
 * the state after the change. */
export const recheckedResolutions = (
  state: ClinicState,
  resolutions: readonly Resolution[],
  now: string,
): Resolution[] => {
  const moved = without(withResolutions(state, resolutions), new Set(undecidedIds(resolutions)));
  // Grouped once: a long closure lists many visits.
  const days = byDay(activeSinceToday(moved.appointments, now));
  const appointments = new Map(state.appointments.map((item) => [item.id, item]));
  return resolutions.map((resolution) => {
    const { appointmentId, action } = resolution;
    if (action.kind !== 'move') return resolution;
    const appointment = appointments.get(appointmentId);
    if (!appointment) throw new Error(`No appointment ${appointmentId}`);
    const others = (days.get(action.slot.day) ?? []).filter(({ id }) => id !== appointmentId);
    const reason = staleReason({ ...moved, appointments: others }, appointment, action.slot, now);
    return reason
      ? { appointmentId, action: { kind: 'undecided', stale: { reason, time: action.slot.time } } }
      : resolution;
  });
};

/** The list as the records are now, for one left open while sync brings changes: the visits the change
 * would leave outside the schedule today, each with what she chose for it. One that was not there when she
 * opened the list waits for her choice, so nothing is moved that she has not seen; one that is gone or fits
 * again drops out, its choice kept by the caller in case it comes back. `since`: when the list was opened,
 * so a visit that starts while she calls stays on it. `after` is the state after the change. */
export const currentChoices = (
  clinic: ClinicState,
  apply: ClinicChange,
  chosen: readonly Resolution[],
  since: string,
  now: string,
): { after: ClinicState; conflicts: Appointment[]; resolutions: Resolution[] } => {
  const after = apply(clinic);
  const conflicts = conflictsOf(clinic, after, since);
  const byId = new Map(chosen.map((item) => [item.appointmentId, item]));
  const listed = conflicts.map(
    ({ id }): Resolution => byId.get(id) ?? { appointmentId: id, action: { kind: 'undecided', added: true } },
  );
  return { after, conflicts, resolutions: recheckedResolutions(after, listed, now) };
};

/** The save of the list: the change with her choices, built on the records as they are at the moment of
 * the save. Null when they changed since she chose (a sync while «Не вдалося зберегти на телефоні» was
 * open brought a visit into the list, took a chosen time or took a visit off it): nothing is saved then,
 * and the list shows what changed instead of saving choices made before it. */
export const savedChoices = (
  current: ClinicState,
  apply: ClinicChange,
  chosen: readonly Resolution[],
  since: string,
  now: string,
): ClinicState | null => {
  const fresh = currentChoices(current, apply, chosen, since, now);
  const same = fresh.resolutions.length === chosen.length && !choicesChanged(chosen, fresh.resolutions);
  return same ? withResolutions(fresh.after, chosen) : null;
};

/** "Не скасовувати" on a visit she chose to cancel: the time it had before, if that is still free, else no
 * time yet, so she picks one. */
export const keptAction = (
  state: ClinicState,
  resolutions: readonly Resolution[],
  appointment: Appointment,
  before: Resolution['action'],
  now: string,
): Resolution['action'] => {
  if (before.kind === 'undecided') return before;
  if (before.kind === 'cancel') return { kind: 'undecided' };
  const back = resolutions.map((item) =>
    item.appointmentId === appointment.id ? { appointmentId: appointment.id, action: before } : item,
  );
  const checked = recheckedResolutions(state, back, now).find((item) => item.appointmentId === appointment.id);
  if (!checked) throw new Error(`No choice for appointment ${appointment.id}`);
  return checked.action;
};

const choiceKey = ({ appointmentId, action }: Resolution): string =>
  `${appointmentId} ${action.kind === 'move' ? `${action.slot.day} ${action.slot.time}` : action.kind}`;

/** Whether she chose anything other than what was proposed, so leaving the list asks first. */
export const choicesChanged = (proposed: readonly Resolution[], current: readonly Resolution[]): boolean => {
  const kept = new Set(proposed.map(choiceKey));
  return current.some((item) => !kept.has(choiceKey(item)));
};

/** How the save ends on "Перенести записи": "Скасувати записи й закрити". */
export type SaveEnding = 'закрити' | 'змінити години' | 'зберегти';

/** The save when every visit is cancelled and nothing moves; null while something does or is undecided. */
export const cancelAllLabel = (resolutions: readonly Resolution[], ending: SaveEnding): string | null => {
  if (resolutions.length === 0 || resolutions.some(({ action }) => action.kind !== 'cancel')) return null;
  return `${resolutions.length === 1 ? 'Скасувати запис і' : 'Скасувати записи й'} ${ending}`;
};
