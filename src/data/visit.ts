import { addDaysToKey, dayKeyOf, MS_PER_MINUTE, momentOf, type DayKey } from '@/format/date';

import { addonMinutes, addonPriceKop, totalsOf } from './addons';
import type { AddonPick, Appointment, Service } from './types';

/** When a visit starts, in ms. */
export const startOf = ({ startsAt }: Appointment): number => new Date(startsAt).getTime();

/** When a visit is over, in ms. */
export const endOf = (appointment: Appointment): number =>
  startOf(appointment) + appointment.durationMin * MS_PER_MINUTE;

/** Whether a visit's time is over. */
export const isOver = (appointment: Appointment, nowMs: number): boolean => endOf(appointment) <= nowMs;

/** Whether a visit's time has begun: it is under way or over. */
export const hasStarted = (appointment: Appointment, nowMs: number): boolean => startOf(appointment) <= nowMs;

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

/** A visit at a new time and maybe another procedure (row 5): room, length and price come from the
 * procedure and the add-ons it keeps, and the marks start over, because they were about the old time. */
export const movedVisit = (
  appointment: Appointment,
  service: Service,
  startsAt: string,
  addons: readonly AddonPick[],
): Appointment => ({
  ...appointment,
  serviceId: service.id,
  roomId: service.roomId,
  startsAt,
  ...totalsOf(service, addons),
  addons,
  attended: null,
  reminder: null,
  reminderAt: null,
});

/** The visits with one in its new version: after a move, or as it was before ("Відмінити", 5.5, 6.2). */
export const withReplaced = (appointments: readonly Appointment[], next: Appointment): Appointment[] => {
  if (!appointments.some(({ id }) => id === next.id)) {
    throw new Error(`No appointment ${next.id}`);
  }
  return appointments.map((item) => (item.id === next.id ? next : item));
};

/** A visit with other add-ons: the length and price it was booked with, its old add-ons taken off and
 * the new ones put on, so a later change of the procedure's price does not reach it. */
export const withAddonPicks = (appointment: Appointment, addons: readonly AddonPick[]): Appointment => ({
  ...appointment,
  addons,
  durationMin: appointment.durationMin - addonMinutes(appointment.addons) + addonMinutes(addons),
  priceKop: appointment.priceKop - addonPriceKop(appointment.addons) + addonPriceKop(addons),
});
