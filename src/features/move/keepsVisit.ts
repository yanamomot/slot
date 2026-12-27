import type { AddonPick, Appointment } from '@/data/types';
import { sameAddons } from '@/features/booking/addons';
import type { Slot } from '@/features/booking/slots';
import { isoAt } from '@/format/date';

/** Whether a move to this time would change nothing: the visit is there already. */
export const keepsVisit = (
  appointment: Appointment,
  to: { serviceId: string; slot: Slot; addons: readonly AddonPick[] },
): boolean =>
  to.serviceId === appointment.serviceId &&
  isoAt(to.slot.day, to.slot.time) === appointment.startsAt &&
  sameAddons(to.addons, appointment.addons);
