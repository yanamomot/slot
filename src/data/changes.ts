import { totalsOf } from './addons';
import type { GuardedClinicChange } from './clinicChange';
import type { Change, GuardedChange } from './commit';
import type { StoredData } from './db/repository';
import type { AddonPick, Appointment, Patient, ReminderMark, Service } from './types';
import { canChange, movedVisit, withAddonPicks, withReplaced } from './visit';

// The changes the screens make to the data, as plain functions of the data at the moment of the save
// (`commit`), so each one is tested without the provider.

/** Who a booking is for: someone already in the records, or a new person. */
export type BookingPatient = { id: string } | { name: string; phoneE164: string };

/** One procedure of a booking: its time and the add-ons ticked for it, kept on the visit as they are now. */
export type BookingItem = { serviceId: string; startsAt: string; addons: readonly AddonPick[] };

/** What "Записано!" shows and "Щось не так? Виправити" takes back. */
export type Booking = { patientId: string; appointmentIds: readonly string[]; newPatient: boolean };

/** Where a visit goes: its procedure, time and the add-ons it keeps (none when the procedure changes). */
export type MoveTo = { serviceId: string; startsAt: string; addons: readonly AddonPick[] };

/** A visit the data is known to have, so a missing one is a bug. Also what "Відмінити" puts back: the
 * visit as it was before a saved change of it. */
export const visitIn = (state: StoredData, appointmentId: string): Appointment => {
  const found = state.appointments.find(({ id }) => id === appointmentId);
  if (!found) throw new Error(`No appointment ${appointmentId}`);
  return found;
};

const serviceIn = (state: StoredData, serviceId: string): Service => {
  const found = state.services.find(({ id }) => id === serviceId);
  if (!found) throw new Error(`No service ${serviceId}`);
  return found;
};

/** Whether the times a booking or a move takes are still free at the moment of the write, judged on the
 * visits that stand in their way (not the ones the change replaces). A save tried again after
 * «Не вдалося зберегти на телефоні» may come minutes after the tap: the time may have passed or been taken. */
export type StillFree = (others: readonly Appointment[], now: string) => boolean;

/**
 * The ids of a new booking. `replacing`: the booking it corrects ("Щось не так? Виправити"). A person
 * that booking added stays new while the correction is still for them, so taking the correction back
 * takes them off too.
 */
export const newBooking = (
  patient: BookingPatient,
  count: number,
  newId: () => string,
  replacing: Booking | null,
): Booking => {
  const patientId = 'id' in patient ? patient.id : newId();
  const keepsNewPatient = replacing !== null && replacing.patientId === patientId && replacing.newPatient;
  return {
    patientId,
    appointmentIds: Array.from({ length: count }, newId),
    newPatient: !('id' in patient) || keepsNewPatient,
  };
};

/**
 * Saves the visits of `booking`, and takes off the booking it corrects in the same write, so a refused
 * save leaves the old booking, never both. The person the wrong booking added goes with it when the
 * correction is for someone else.
 */
export const booked =
  (
    patient: BookingPatient,
    items: readonly BookingItem[],
    booking: Booking,
    replacing: Booking | null,
    stillFree: StillFree,
  ): GuardedChange =>
  (state, now) => {
    const replaced = new Set(replacing?.appointmentIds);
    if (
      !stillFree(
        state.appointments.filter(({ id }) => !replaced.has(id)),
        now,
      )
    )
      return null;
    const created = items.map(({ serviceId, startsAt, addons }, index): Appointment => {
      const id = booking.appointmentIds[index];
      if (id === undefined) throw new Error(`No id for visit ${index} of the booking`);
      const service = serviceIn(state, serviceId);
      return {
        id,
        patientId: booking.patientId,
        serviceId,
        roomId: service.roomId,
        startsAt,
        ...totalsOf(service, addons),
        addons,
        status: 'active',
        attended: null,
        reminder: null,
        reminderAt: null,
      };
    });
    const leaving = replacing?.newPatient && replacing.patientId !== booking.patientId ? replacing.patientId : null;
    return {
      ...state,
      patients: [
        ...state.patients.filter(({ id }) => id !== leaving),
        ...('id' in patient ? [] : [{ id: booking.patientId, ...patient }]),
      ],
      appointments: [...state.appointments.filter(({ id }) => !replaced.has(id)), ...created],
    };
  };

/** Takes a booking back, with the person it added. */
export const unbooked =
  ({ patientId, appointmentIds, newPatient }: Booking): Change =>
  (state) => {
    const ids = new Set(appointmentIds);
    return {
      ...state,
      appointments: state.appointments.filter(({ id }) => !ids.has(id)),
      patients: newPatient ? state.patients.filter(({ id }) => id !== patientId) : state.patients,
    };
  };

/** A change of one visit. The screen showed it as it was at the tap; by the write a sync may have cancelled
 * or removed it, or the day may have gone by: `edit` gives null then, and the change is outdated. */
const visitChanged =
  (
    appointmentId: string,
    edit: (state: StoredData, appointment: Appointment, now: string) => Appointment | null,
  ): GuardedChange =>
  (state, now) => {
    const found = state.appointments.find(({ id }) => id === appointmentId);
    const next = found && edit(state, found, now);
    return next ? { ...state, appointments: withReplaced(state.appointments, next) } : null;
  };

export const attendedSet = (appointmentId: string, attended: boolean | null): GuardedChange =>
  visitChanged(appointmentId, (_state, item) => ({ ...item, attended }));

/** The answer to a reminder call, marked at the moment it is saved. */
export const reminderSet = (appointmentId: string, reminder: ReminderMark | null): GuardedChange =>
  visitChanged(appointmentId, (_state, item, now) => ({
    ...item,
    reminder,
    reminderAt: reminder === null ? null : now,
  }));

/** A move of a visit that can still change (`canChange`) to a time that is still free. */
export const moved = (appointmentId: string, { serviceId, startsAt, addons }: MoveTo, stillFree: StillFree) =>
  visitChanged(appointmentId, (state, found, now) =>
    canChange(found, now) &&
    stillFree(
      state.appointments.filter(({ id }) => id !== appointmentId),
      now,
    )
      ? movedVisit(found, serviceIn(state, serviceId), startsAt, addons)
      : null,
  );

export const cancelled = (appointmentId: string) =>
  visitChanged(appointmentId, (_state, found, now) =>
    canChange(found, now) ? { ...found, status: 'cancelled' } : null,
  );

/** Other add-ons on any visit not cancelled, a past one too. */
export const addonsChanged = (appointmentId: string, addons: readonly AddonPick[]) =>
  visitChanged(appointmentId, (_state, found) => (found.status === 'active' ? withAddonPicks(found, addons) : null));

/** A visit put back as it was ("Відмінити"), unless it is no longer in the data. */
export const visitRestored = (previous: Appointment) => visitChanged(previous.id, () => previous);

export const patientUpdated =
  (patient: Patient): Change =>
  (state) => {
    if (!state.patients.some(({ id }) => id === patient.id)) throw new Error(`No patient ${patient.id}`);
    return { ...state, patients: state.patients.map((item) => (item.id === patient.id ? patient : item)) };
  };

/** A change of the settings and the visits it moved or cancelled; the people stay as they are. */
export const clinicChanged =
  (change: GuardedClinicChange): GuardedChange =>
  (state) => {
    const next = change(state);
    return next && { ...next, patients: state.patients };
  };
