import type { Appointment } from '@/data/types';
import type { DayKey } from '@/format/date';

import { overlapsWith, patientVisitsOf, spanOfVisit, type ClockSpan, type ScheduleData } from './slots';

// What a time set by hand runs into ("Інший час вручну", 4.2). It warns and never blocks.

/** A procedure the patient has at a time: picked in this booking, or saved before. */
export type PatientSpan = ClockSpan & { serviceId: string };

export type ManualTime = {
  roomId: string;
  day: DayKey;
  time: ClockSpan;
  /** The patient already in the records, if any. */
  patientId: string | null;
  /** The other procedures of this booking with a time on this day. */
  picked: readonly PatientSpan[];
};

export type ManualClashes = {
  /** Visits of the room the time runs over. */
  room: Appointment[];
  /** What the patient has at that time elsewhere, in time order. */
  patient: PatientSpan[];
};

// Wall-clock times are zero-padded ("09:05"), so they compare as text.
const overlaps = (a: ClockSpan, b: ClockSpan): boolean => a.start < b.end && b.start < a.end;

export const manualClashes = (
  data: ScheduleData,
  { roomId, day, time, patientId, picked }: ManualTime,
): ManualClashes => {
  // A visit of the patient in this room is already named among the room's visits.
  const saved =
    patientId === null
      ? []
      : patientVisitsOf(data.appointments, patientId, day)
          .filter((item) => item.roomId !== roomId)
          .map((item) => ({ serviceId: item.serviceId, ...spanOfVisit(item) }));
  return {
    room: overlapsWith(data, roomId, day, time),
    patient: [...picked, ...saved]
      .filter((item) => overlaps(item, time))
      .sort((a, b) => a.start.localeCompare(b.start)),
  };
};
