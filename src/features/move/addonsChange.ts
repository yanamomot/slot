import type { AddonPick, Appointment, ClinicState } from '@/data/types';
import { appointmentsOfDay, startOf, withAddonPicks } from '@/data/visit';
import { busyOf, hoursOf, minutesOf, patientVisitsOf } from '@/features/booking/slots';
import { dayKeyOf, formatTime } from '@/format/date';

// Other add-ons on a visit that is already booked (the add-ons design, "Changing add-ons on a visit").
// Only the time the add-ons add is checked: what was there before is not this change's doing, and a
// visit saved before with «Зберегти все одно» still gets asked about when it grows further.

/** What the longer visit runs into, the most pressing first. */
export type AddonsClash =
  /** The next visit of the same room. */
  | { kind: 'visit'; visit: Appointment }
  /** Another procedure of the same person, in any room: one person cannot be in two rooms. */
  | { kind: 'patient'; visit: Appointment }
  /** A break, closed time or the end of the room's working day. */
  | { kind: 'hours' };

export type AddonsChange =
  /** It fits as it is, it is not longer, or it has already started: it records what was done. */
  { kind: 'save'; next: Appointment } | { kind: 'doesNotFit'; next: Appointment; clash: AddonsClash };

type Span = { start: number; end: number };

const overlaps = (a: Span, b: Span): boolean => a.start < b.end && b.start < a.end;

const spanOf = (appointment: Appointment): Span => {
  const start = minutesOf(formatTime(appointment.startsAt));
  return { start, end: start + appointment.durationMin };
};

const clashOf = (clinic: ClinicState, appointment: Appointment, next: Appointment): AddonsClash | null => {
  const added: Span = { start: spanOf(appointment).end, end: spanOf(next).end };
  if (added.end <= added.start) return null;
  const day = dayKeyOf(appointment.startsAt);
  const firstInTheWay = (visits: readonly Appointment[]): Appointment | undefined =>
    visits
      .filter((item) => item.id !== appointment.id && overlaps(spanOf(item), added))
      .sort((a, b) => startOf(a) - startOf(b))[0];
  const sameRoom = firstInTheWay(
    appointmentsOfDay(clinic.appointments, day).filter(
      (item) => item.status === 'active' && item.roomId === appointment.roomId,
    ),
  );
  if (sameRoom) return { kind: 'visit', visit: sameRoom };
  const samePerson = firstInTheWay(patientVisitsOf(clinic.appointments, appointment.patientId, day));
  if (samePerson) return { kind: 'patient', visit: samePerson };
  const hours = hoursOf(clinic, appointment.roomId, day);
  const fixed = busyOf({ ...clinic, appointments: [] }, appointment.roomId, day);
  const outOfHours =
    hours === undefined ||
    added.end > minutesOf(hours.end) ||
    fixed.some((span) => overlaps({ start: minutesOf(span.start), end: minutesOf(span.end) }, added));
  return outOfHours ? { kind: 'hours' } : null;
};

export const addonsChangeOutcome = (
  clinic: ClinicState,
  appointment: Appointment,
  addons: readonly AddonPick[],
  now: string,
): AddonsChange => {
  const next = withAddonPicks(appointment, addons);
  if (startOf(appointment) <= new Date(now).getTime()) return { kind: 'save', next };
  const clash = clashOf(clinic, appointment, next);
  return clash === null ? { kind: 'save', next } : { kind: 'doesNotFit', next, clash };
};
