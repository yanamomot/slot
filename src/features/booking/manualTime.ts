import type { Appointment } from '@/data/types';
import type { DayKey } from '@/format/date';

import {
  breaksOf,
  closuresOf,
  hoursOf,
  overlapsWith,
  patientVisitsOf,
  spanOfVisit,
  type ClockSpan,
  type ScheduleData,
} from './slots';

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
  /** Why the room does not work then, as whole sentences for the warning. */
  schedule: string[];
};

// Wall-clock times are zero-padded ("09:05"), so they compare as text.
const overlaps = (a: ClockSpan, b: ClockSpan): boolean => a.start < b.end && b.start < a.end;

/** A day off or a day closed whole; else what of the hours, breaks and closed time the time runs into. */
const scheduleWarnings = (data: ScheduleData, roomId: string, day: DayKey, time: ClockSpan): string[] => {
  const closures = closuresOf(data, roomId, day);
  const hours = hoursOf(data, roomId, day);
  if (!hours) {
    return closures.some(({ kind }) => kind === 'days')
      ? ['Цього дня кабінет закритий.']
      : ['Цього дня кабінет не працює.'];
  }
  const set = `${time.start}–${time.end}`;
  const runsInto = (what: string, span: ClockSpan): string[] =>
    overlaps(span, time) ? [`${set} накладається на ${what} (${span.start}–${span.end}).`] : [];
  const outside = time.start < hours.start || time.end > hours.end;
  return [
    ...(outside ? [`${set} виходить за робочий час кабінету (${hours.start}–${hours.end}).`] : []),
    ...breaksOf(data, roomId, day).flatMap((item) => runsInto('перерву', item)),
    ...closures.flatMap((closure) => (closure.kind === 'time' ? runsInto('закритий час', closure) : [])),
  ];
};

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
    schedule: scheduleWarnings(data, roomId, day, time),
  };
};
