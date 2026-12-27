import type { Booking } from '@/data/store';
import type { ClinicChange } from '@/data/clinicChange';
import type { Appointment } from '@/data/types';

// "Щось не так? Виправити" (2.6): the saved booking stays until the corrected one is saved, so leaving
// the steps half-way loses nothing.

/** The visits without those of the booking being corrected: their time is free for the correction. */
export const withoutBooking = (appointments: readonly Appointment[], booking: Booking | null): Appointment[] =>
  appointments.filter(({ id }) => !booking?.appointmentIds.includes(id));

type Writes = {
  unbook: (booking: Booking) => Promise<boolean>;
  changeClinic: (change: ClinicChange) => Promise<unknown>;
};

/**
 * Takes off the booking that `next`, already saved, corrects, and gives `next` as "Записано!" keeps it.
 * The order means a refused second write leaves two records to see, never none; she has then been told
 * by «Не вдалося зберегти на телефоні».
 */
export const replaceBooking = async (writes: Writes, old: Booking, next: Booking): Promise<Booking> => {
  const samePatient = next.patientId === old.patientId;
  if (old.newPatient && !samePatient) {
    // The person added by the wrong booking goes with it.
    await writes.unbook(old);
  } else {
    // Not `unbook`: it would also drop the "щойно додано" mark of the corrected visits.
    await writes.changeClinic((current) => ({
      ...current,
      appointments: withoutBooking(current.appointments, old),
    }));
  }
  return { ...next, newPatient: next.newPatient || (samePatient && old.newPatient) };
};
