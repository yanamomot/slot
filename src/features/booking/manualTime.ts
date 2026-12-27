import { WHEEL_STEP_MIN } from '@/config';
import { lookup } from '@/data/lookup';
import type { Appointment, ClockTime, Patient, Service } from '@/data/types';
import { momentOf, type DayKey } from '@/format/date';
import { lowerFirst, surnameOf } from '@/format/text';

import {
  addMinutesToClock,
  breaksOf,
  ceilToStep,
  closuresOf,
  hoursOf,
  overlapsWith,
  patientVisitsOf,
  spanOfVisit,
  type ClockSpan,
  type ScheduleData,
} from './slots';

// What a time set by hand runs into ("Інший час вручну", 4.2, in a booking and in a move). It warns and never
// blocks.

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

/** Where the wheels start: the time picked on the step before, else the room's opening. A free time can
 * sit off the wheel's step (an add-on of 7 minutes ends a visit at 09:37): the wheels take the next
 * mark, which is still free of the visit before. */
export const initialManualTime = (at: ClockTime | undefined, opening: ClockTime | undefined): ClockTime =>
  ceilToStep(at ?? opening ?? '00:00', WHEEL_STEP_MIN);

export type ManualRequest = Omit<ManualTime, 'time'> & {
  start: ClockTime;
  durationMin: number;
  patientName: string;
  now: string;
};

export type ManualData = ScheduleData & { patients: readonly Patient[]; services: readonly Service[] };

export type ManualTimeView = {
  end: ClockTime;
  /** A time gone by cannot be saved. */
  future: boolean;
  /** Whose visits of the room the time runs over, "Коваль (гастроскопія, 11:00–11:30)". */
  others: string[];
  /** Whole sentences for the rest: what the patient has then, why the room does not work then. */
  sentences: string[];
};

export const manualTimeView = (
  data: ManualData,
  { start, durationMin, patientName, now, ...request }: ManualRequest,
): ManualTimeView => {
  const end = addMinutesToClock(start, durationMin);
  const clashes = manualClashes(data, { ...request, time: { start, end } });
  const nameOf = (serviceId: string): string => lowerFirst(lookup(data.services, serviceId, 'service').name);
  const others = clashes.room.map((appointment) => {
    const patient = lookup(data.patients, appointment.patientId, 'patient');
    const span = spanOfVisit(appointment);
    return `${surnameOf(patient.name)} (${nameOf(appointment.serviceId)}, ${span.start}–${span.end})`;
  });
  // "У цей час у Коваль гастроскопія (11:00–11:30)": the case-free form, as the surname is not declined.
  const own = clashes.patient.map((item) => `${nameOf(item.serviceId)} (${item.start}–${item.end})`);
  const ownSentence = own.length > 0 ? [`У цей час у ${surnameOf(patientName)} ${own.join(' і ')}.`] : [];
  return {
    end,
    future: momentOf(request.day, start).getTime() > new Date(now).getTime(),
    others,
    sentences: [...ownSentence, ...clashes.schedule],
  };
};
