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

/** A visit of the data; a change names only visits the data has, so a missing one is a bug. Also what
 * "Відмінити" puts back: the visit as it was before a saved change of it. */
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

/** A visit that may be moved or cancelled; the screens only offer those, so anything else is a bug. */
const changeableIn = (state: StoredData, appointmentId: string, now: string): Appointment => {
  const found = visitIn(state, appointmentId);
  if (!canChange(found, now)) throw new Error(`Appointment ${appointmentId} can no longer be changed`);
  return found;
};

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
  (patient: BookingPatient, items: readonly BookingItem[], booking: Booking, replacing: Booking | null): Change =>
  (state) => {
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
    const replaced = new Set(replacing?.appointmentIds);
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

const visitChanged =
  (appointmentId: string, edit: (state: StoredData, appointment: Appointment) => Appointment): Change =>
  (state) => ({ ...state, appointments: withReplaced(state.appointments, edit(state, visitIn(state, appointmentId))) });

export const attendedSet = (appointmentId: string, attended: boolean | null): Change =>
  visitChanged(appointmentId, (_state, item) => ({ ...item, attended }));

/** The answer to a reminder call, marked at `now`. */
export const reminderSet = (appointmentId: string, reminder: ReminderMark | null, now: string): Change =>
  visitChanged(appointmentId, (_state, item) => ({ ...item, reminder, reminderAt: reminder === null ? null : now }));

export const moved = (appointmentId: string, { serviceId, startsAt, addons }: MoveTo, now: string): Change =>
  visitChanged(appointmentId, (state) =>
    movedVisit(changeableIn(state, appointmentId, now), serviceIn(state, serviceId), startsAt, addons),
  );

export const cancelled = (appointmentId: string, now: string): Change =>
  visitChanged(appointmentId, (state) => ({ ...changeableIn(state, appointmentId, now), status: 'cancelled' }));

/** Other add-ons on any visit not cancelled, a past one too. */
export const addonsChanged = (appointmentId: string, addons: readonly AddonPick[]): Change =>
  visitChanged(appointmentId, (_state, found) => {
    if (found.status !== 'active') throw new Error(`Appointment ${appointmentId} is cancelled`);
    return withAddonPicks(found, addons);
  });

/** A visit put back as it was ("Відмінити"). */
export const visitRestored = (previous: Appointment): Change => visitChanged(previous.id, () => previous);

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
