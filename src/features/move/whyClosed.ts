import type { Appointment } from '@/data/types';

/** What TalkBack says when a screen that changes a visit closes by itself: a sync cancelled the visit, or
 * its day went by while the screen was open. */
export const whyClosed = (appointment: Appointment): string =>
  appointment.status === 'active' ? 'Запис уже не можна перенести.' : 'Запис скасовано.';
