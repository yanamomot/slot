import type { DayKey } from '@/format/date';
import type { RoomColorKey } from '@/theme/tokens';

// App-side shapes of the tables in the data model (the sync fields stay in the database).

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Monday to Sunday. */
export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

/** Wall-clock time in the clinic's zone, "HH:MM". */
export type ClockTime = string;

export type Room = {
  id: string;
  name: string;
  color: RoomColorKey;
  hidden: boolean;
};

export type WorkingHours = {
  id: string;
  roomId: string;
  weekday: Weekday;
  start: ClockTime;
  end: ClockTime;
};

/** A break of one room on one weekday; a weekday may have any number of them. */
export type DailyBreak = {
  id: string;
  roomId: string;
  weekday: Weekday;
  start: ClockTime;
  end: ClockTime;
};

/** Time closed in one room or in all of them (roomId null): whole days, or a part of one day (row 11). */
export type Closure = { id: string; roomId: string | null } & (
  { kind: 'days'; from: DayKey; to: DayKey } | { kind: 'time'; day: DayKey; start: ClockTime; end: ClockTime }
);

export type Service = {
  id: string;
  roomId: string;
  name: string;
  durationMin: number;
  priceKop: number;
  hidden: boolean;
};

/** An extra a procedure may come with (biopsy, sedation): its minutes and price are added to the
 * procedure's, and either may be absent. */
export type ServiceAddon = {
  id: string;
  serviceId: string;
  name: string;
  durationMin: number | null;
  priceKop: number | null;
  hidden: boolean;
};

/** An add-on as a visit keeps it, copied when picked: a later change of the catalogue leaves the visit
 * as it was booked. */
export type AddonPick = {
  id: string;
  name: string;
  minutes: number | null;
  priceKop: number | null;
};

export type Patient = {
  id: string;
  name: string;
  phoneE164: string;
};

export type AppointmentStatus = 'active' | 'cancelled';

/** The reminder call before the visit: null until called. */
export type ReminderMark = 'confirmed' | 'no_answer';

export type Appointment = {
  id: string;
  patientId: string;
  serviceId: string;
  roomId: string;
  /** ISO 8601 with the Europe/Kyiv offset. */
  startsAt: string;
  /** The total: the procedure's own minutes and those of its add-ons. */
  durationMin: number;
  /** The total: the procedure's own price and those of its add-ons. */
  priceKop: number;
  /** The add-ons as booked, in the clinic's order. */
  addons: readonly AddonPick[];
  status: AppointmentStatus;
  /** null until marked as came or did not come. */
  attended: boolean | null;
  reminder: ReminderMark | null;
  /** When the reminder mark was set; null with no mark. */
  reminderAt: string | null;
};

/** Everything the settings change at once, with the visits: one snapshot, so a change and its
 * conflicts are saved together and "Відмінити" puts the copy back (rows 9–11). */
export type ClinicState = {
  rooms: readonly Room[];
  services: readonly Service[];
  serviceAddons: readonly ServiceAddon[];
  workingHours: readonly WorkingHours[];
  dailyBreaks: readonly DailyBreak[];
  closures: readonly Closure[];
  appointments: readonly Appointment[];
};

export type CallKind = 'incoming' | 'outgoing' | 'missed';

/** One line of the phone's call log: read for "Останні дзвінки", never stored or synced. */
export type CallLogEntry = {
  id: string;
  phoneE164: string;
  kind: CallKind;
  /** ISO 8601 with the Europe/Kyiv offset. */
  at: string;
  /** The name in the phone's contacts, null when the number is not there. */
  contactName: string | null;
};

/** The call in progress, seen by the caller-ID service ("Зараз на лінії"). */
export type ActiveCall = {
  phoneE164: string;
  /** ISO 8601 with the Europe/Kyiv offset. */
  startedAt: string;
};
