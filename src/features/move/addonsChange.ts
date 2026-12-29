import type { AddonPick, Appointment, ClinicState } from '@/data/types';
import { appointmentsOfDay, hasStarted, startOf, withAddonPicks } from '@/data/visit';
import {
  breaksOf,
  closuresOf,
  hoursOf,
  minutesOf,
  minuteSpanOfVisit,
  overlaps,
  patientVisitsOf,
  toSpan,
  type ClockSpan,
  type Span,
} from '@/data/slots';
import { dayKeyOf } from '@/format/date';

// Other add-ons on a visit that is already booked (the add-ons design, "Changing add-ons on a visit").
// Only the time the add-ons add is checked: what was there before is not this change's doing, and a
// visit saved before with «Зберегти все одно» still gets asked about when it grows further.

/** What the longer visit runs into, the most pressing first. */
export type AddonsClash =
  /** The next visit of the same room. */
  | { kind: 'visit'; visit: Appointment }
  /** Another procedure of the same person, in any room: one person cannot be in two rooms. */
  | { kind: 'patient'; visit: Appointment }
  /** The room's break, or time closed by hand: the first one the added time runs into. */
  | { kind: 'break' | 'closed'; span: ClockSpan }
  /** The end of the room's working day, or a day it does not work. */
  | { kind: 'hours' };

export type AddonsChange =
  /** It fits as it is, it is not longer, or it has already started: it records what was done. */
  { kind: 'save'; next: Appointment } | { kind: 'doesNotFit'; next: Appointment; clash: AddonsClash };

const clashOf = (clinic: ClinicState, appointment: Appointment, next: Appointment): AddonsClash | null => {
  const added: Span = { start: minuteSpanOfVisit(appointment).end, end: minuteSpanOfVisit(next).end };
  if (added.end <= added.start) return null;
  const day = dayKeyOf(appointment.startsAt);
  const firstInTheWay = (visits: readonly Appointment[]): Appointment | undefined =>
    visits
      .filter((item) => item.id !== appointment.id && overlaps(minuteSpanOfVisit(item), added))
      .sort((a, b) => startOf(a) - startOf(b))[0];
  const sameRoom = firstInTheWay(
    appointmentsOfDay(clinic.appointments, day).filter(
      (item) => item.status === 'active' && item.roomId === appointment.roomId,
    ),
  );
  if (sameRoom) return { kind: 'visit', visit: sameRoom };
  const samePerson = firstInTheWay(patientVisitsOf(clinic.appointments, appointment.patientId, day));
  if (samePerson) return { kind: 'patient', visit: samePerson };
  const notWorking = [
    ...breaksOf(clinic, appointment.roomId, day).map(({ start, end }) => ({
      kind: 'break' as const,
      span: { start, end },
    })),
    ...closuresOf(clinic, appointment.roomId, day).flatMap((closure) =>
      closure.kind === 'time' ? [{ kind: 'closed' as const, span: { start: closure.start, end: closure.end } }] : [],
    ),
  ]
    .filter(({ span }) => overlaps(toSpan(span), added))
    .sort((a, b) => minutesOf(a.span.start) - minutesOf(b.span.start))[0];
  if (notWorking) return notWorking;
  const hours = hoursOf(clinic, appointment.roomId, day);
  return hours === undefined || added.end > minutesOf(hours.end) ? { kind: 'hours' } : null;
};

export const addonsChangeOutcome = (
  clinic: ClinicState,
  appointment: Appointment,
  addons: readonly AddonPick[],
  now: string,
): AddonsChange => {
  const next = withAddonPicks(appointment, addons);
  if (hasStarted(appointment, new Date(now).getTime())) return { kind: 'save', next };
  const clash = clashOf(clinic, appointment, next);
  return clash === null ? { kind: 'save', next } : { kind: 'doesNotFit', next, clash };
};
