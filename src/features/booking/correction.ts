import type { Booking } from '@/data/store';
import type { Appointment } from '@/data/types';

// "Щось не так? Виправити" (2.6): the saved booking stays until the corrected one is saved, so leaving
// the steps half-way loses nothing. The save of the correction takes it off (`book`, `replacing`).

/** The visits without those of the booking being corrected: their time is free for the correction. */
export const withoutBooking = (appointments: readonly Appointment[], booking: Booking | null): Appointment[] =>
  appointments.filter(({ id }) => !booking?.appointmentIds.includes(id));
