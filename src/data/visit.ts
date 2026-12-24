import { dayKeyOf } from '@/format/date';

import type { Appointment } from './types';

/** Whether a visit can still be moved or cancelled: active, not on a day gone by, and not one the
 * patient already came to (5.1). */
export const canChange = (appointment: Appointment, now: string): boolean =>
  appointment.status === 'active' && appointment.attended !== true && dayKeyOf(appointment.startsAt) >= dayKeyOf(now);
