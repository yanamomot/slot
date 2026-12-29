import { addMinutesToClock, spanOfVisit, type Slot } from '@/data/slots';
import type { Appointment, Service } from '@/data/types';
import { appointmentsOfDay } from '@/data/visit';
import { momentOf, type DayKey } from '@/format/date';

// Whether a time picked a while ago can still be saved: the clock goes on, and a visit may take the time
// meanwhile (moved from a card opened over the booking, or synced in).

/** A picked time. `over`: the visits it already ran over when she set it by hand, which she accepted. */
export type TimePick = Slot & { over?: readonly string[] };

export type PickState = 'free' | 'taken' | 'passed';

/** What a time is picked for. */
export type Wanted = { roomId: string; durationMin: number; patientId: string | null };

// A visit moved since is another obstacle, so its start is part of what was accepted.
const keyOf = ({ id, startsAt }: Appointment): string => `${id} ${startsAt}`;

/** The visits a time runs over: those of the room, and the patient's own in any room. */
const inTheWay = (
  appointments: readonly Appointment[],
  day: DayKey,
  time: string,
  { roomId, durationMin, patientId }: Wanted,
): Appointment[] => {
  const end = addMinutesToClock(time, durationMin);
  return appointmentsOfDay(appointments, day).filter((item) => {
    if (item.status !== 'active' || (item.roomId !== roomId && item.patientId !== patientId)) return false;
    const span = spanOfVisit(item);
    return span.start < end && time < span.end;
  });
};

/** The visits to keep with a time set by hand, as accepted. */
export const acceptedOver = (appointments: readonly Appointment[], { day, time }: Slot, wanted: Wanted): string[] =>
  inTheWay(appointments, day, time, wanted).map(keyOf);

export const pickStateOf = (
  appointments: readonly Appointment[],
  { day, time, over = [] }: TimePick,
  wanted: Wanted,
  now: string,
): PickState => {
  if (momentOf(day, time).getTime() <= new Date(now).getTime()) return 'passed';
  return inTheWay(appointments, day, time, wanted).every((item) => over.includes(keyOf(item))) ? 'free' : 'taken';
};

/** The first procedure of a booking whose picked time can no longer be saved, or -1. */
export const firstStalePick = (
  appointments: readonly Appointment[],
  procedures: readonly Service[],
  picks: Readonly<Record<string, TimePick>>,
  patientId: string | null,
  now: string,
): number =>
  procedures.findIndex(({ id, roomId, durationMin }) => {
    const pick = picks[id];
    return pick !== undefined && pickStateOf(appointments, pick, { roomId, durationMin, patientId }, now) !== 'free';
  });

/** What the time step says about a pick that cannot stay. */
export const staleText = (state: Exclude<PickState, 'free'>, time: string): string =>
  state === 'passed' ? 'Цей час уже минув. Виберіть інший.' : `Час ${time} уже не вільний. Виберіть інший.`;

/** The id of the time step of one service: its index, "0" for the first (opened with no index). */
export const timeStepId = (index: unknown): string => (typeof index === 'string' ? index : '0');
