import { addDaysToKey, dayKeyOf, MS_PER_MINUTE, momentOf, type DayKey } from '@/format/date';

import type { Appointment } from './types';

/** When a visit starts, in ms. */
export const startOf = ({ startsAt }: Appointment): number => new Date(startsAt).getTime();

/** When a visit is over, in ms. */
export const endOf = (appointment: Appointment): number =>
  startOf(appointment) + appointment.durationMin * MS_PER_MINUTE;

/** The visits that start on a day in the clinic's time zone. Compares instants, so the time zone
 * is worked out once per day, not once per visit. */
export const appointmentsOfDay = (appointments: readonly Appointment[], day: DayKey): Appointment[] => {
  const from = momentOf(day, '00:00').getTime();
  const to = momentOf(addDaysToKey(day, 1), '00:00').getTime();
  return appointments.filter((appointment) => {
    const start = startOf(appointment);
    return from <= start && start < to;
  });
};

/** Whether a visit can still be moved or cancelled: active, not on a day gone by, and not one the
 * patient already came to (5.1). */
export const canChange = (appointment: Appointment, now: string): boolean =>
  appointment.status === 'active' && appointment.attended !== true && dayKeyOf(appointment.startsAt) >= dayKeyOf(now);
