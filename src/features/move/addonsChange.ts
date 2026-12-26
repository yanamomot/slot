import type { AddonPick, Appointment, ClinicState } from '@/data/types';
import { startOf, withAddonPicks, withReplaced } from '@/data/visit';
import { conflictsOf } from '@/features/settings/conflicts';

// Other add-ons on a visit that is already booked (the add-ons design, "Changing add-ons on a visit").

export type AddonsChange =
  /** It fits as it is, or it has already started: it records what was done. */
  | { kind: 'save'; next: Appointment }
  /** The longer visit runs into the visits after it, a break, a closure or the end of the day. */
  | { kind: 'doesNotFit'; next: Appointment; overlapping: Appointment[] };

export const addonsChangeOutcome = (
  clinic: ClinicState,
  appointment: Appointment,
  addons: readonly AddonPick[],
  now: string,
): AddonsChange => {
  const next = withAddonPicks(appointment, addons);
  if (startOf(appointment) <= new Date(now).getTime()) return { kind: 'save', next };
  const after = { ...clinic, appointments: withReplaced(clinic.appointments, next) };
  const overlapping = conflictsOf(clinic, after, now);
  return overlapping.length === 0 ? { kind: 'save', next } : { kind: 'doesNotFit', next, overlapping };
};
