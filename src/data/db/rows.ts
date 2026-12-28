import { isDayKey } from '@/format/date';
import { roomPalettes, type RoomColorKey } from '@/theme/tokens';

import { parseAddonPicks } from '../addons';
import { AppError } from '../appError';
import type {
  Appointment,
  AppointmentStatus,
  Closure,
  DailyBreak,
  Patient,
  ReminderMark,
  Room,
  Service,
  ServiceAddon,
  Weekday,
  WorkingHours,
} from '../types';
import { WEEKDAYS } from '../types';

// The rows of the local tables (docs: the data model) and their app-side shapes. SQLite has no
// booleans, so true/false are stored as 1/0. Every table also has the sync fields (created_at,
// updated_at, version, deleted); only `deleted` matters on the phone until sync arrives.

export type RoomRow = { id: string; name: string; color: string; hidden: number };
export type WorkingHoursRow = { id: string; room_id: string; weekday: number; start: string; end: string };
export type DailyBreakRow = { id: string; room_id: string; weekday: number; start: string; end: string };
export type ServiceRow = {
  id: string;
  room_id: string;
  name: string;
  duration_min: number;
  price_kop: number;
  hidden: number;
};
export type ServiceAddonRow = {
  id: string;
  service_id: string;
  name: string;
  duration_min: number | null;
  price_kop: number | null;
  hidden: number;
};
export type PatientRow = { id: string; name: string; phone_e164: string };
export type AppointmentRow = {
  id: string;
  patient_id: string;
  service_id: string;
  room_id: string;
  starts_at: string;
  duration_min: number;
  price_kop: number;
  /** The picked add-ons as JSON text (`parseAddonPicks`). */
  addons: string;
  status: string;
  attended: number | null;
  reminder: string | null;
  reminder_at: string | null;
};
/** Whole days have no start and end; a part of a day has both, with date_from = date_to. */
export type ClosureRow = {
  id: string;
  room_id: string | null;
  date_from: string;
  date_to: string;
  start: string | null;
  end: string | null;
};

export const isRoomColor = (value: string): value is RoomColorKey => Object.hasOwn(roomPalettes.light, value);

// A value the app never writes means the file was changed by something else: stop, do not guess.
const bad = (table: string, id: string, field: string, value: unknown): Error =>
  new AppError('bad-local-row', `Bad ${field} ${String(value)} in ${table} ${id}`);

const flag = (table: string, id: string, field: string, value: number): boolean => {
  if (value !== 0 && value !== 1) throw bad(table, id, field, value);
  return value === 1;
};

const day = (table: string, id: string, field: string, value: string) => {
  if (!isDayKey(value)) throw bad(table, id, field, value);
  return value;
};

export const roomOf = (row: RoomRow): Room => {
  if (!isRoomColor(row.color)) throw bad('rooms', row.id, 'color', row.color);
  return { id: row.id, name: row.name, color: row.color, hidden: flag('rooms', row.id, 'hidden', row.hidden) };
};
export const roomRow = (room: Room): RoomRow => ({ ...room, hidden: room.hidden ? 1 : 0 });

const weekdayOf = (table: string, id: string, value: number): Weekday => {
  const weekday = WEEKDAYS.find((item) => item === value);
  if (!weekday) throw bad(table, id, 'weekday', value);
  return weekday;
};

export const workingHoursOf = (row: WorkingHoursRow): WorkingHours => ({
  id: row.id,
  roomId: row.room_id,
  weekday: weekdayOf('working_hours', row.id, row.weekday),
  start: row.start,
  end: row.end,
});
export const workingHoursRow = (hours: WorkingHours): WorkingHoursRow => ({
  id: hours.id,
  room_id: hours.roomId,
  weekday: hours.weekday,
  start: hours.start,
  end: hours.end,
});

export const dailyBreakOf = (row: DailyBreakRow): DailyBreak => ({
  id: row.id,
  roomId: row.room_id,
  weekday: weekdayOf('daily_breaks', row.id, row.weekday),
  start: row.start,
  end: row.end,
});
export const dailyBreakRow = (item: DailyBreak): DailyBreakRow => ({
  id: item.id,
  room_id: item.roomId,
  weekday: item.weekday,
  start: item.start,
  end: item.end,
});

export const serviceOf = (row: ServiceRow): Service => ({
  id: row.id,
  roomId: row.room_id,
  name: row.name,
  durationMin: row.duration_min,
  priceKop: row.price_kop,
  hidden: flag('services', row.id, 'hidden', row.hidden),
});
export const serviceRow = (service: Service): ServiceRow => ({
  id: service.id,
  room_id: service.roomId,
  name: service.name,
  duration_min: service.durationMin,
  price_kop: service.priceKop,
  hidden: service.hidden ? 1 : 0,
});

export const serviceAddonOf = (row: ServiceAddonRow): ServiceAddon => ({
  id: row.id,
  serviceId: row.service_id,
  name: row.name,
  durationMin: row.duration_min,
  priceKop: row.price_kop,
  hidden: flag('service_addons', row.id, 'hidden', row.hidden),
});
export const serviceAddonRow = (addon: ServiceAddon): ServiceAddonRow => ({
  id: addon.id,
  service_id: addon.serviceId,
  name: addon.name,
  duration_min: addon.durationMin,
  price_kop: addon.priceKop,
  hidden: addon.hidden ? 1 : 0,
});

export const patientOf = (row: PatientRow): Patient => ({ id: row.id, name: row.name, phoneE164: row.phone_e164 });
export const patientRow = (patient: Patient): PatientRow => ({
  id: patient.id,
  name: patient.name,
  phone_e164: patient.phoneE164,
});

const STATUSES: readonly AppointmentStatus[] = ['active', 'cancelled'];
const REMINDERS: readonly ReminderMark[] = ['confirmed', 'no_answer'];

export const appointmentOf = (row: AppointmentRow): Appointment => {
  const status = STATUSES.find((item) => item === row.status);
  if (!status) throw bad('appointments', row.id, 'status', row.status);
  const reminder = row.reminder === null ? null : REMINDERS.find((item) => item === row.reminder);
  if (reminder === undefined) throw bad('appointments', row.id, 'reminder', row.reminder);
  return {
    id: row.id,
    patientId: row.patient_id,
    serviceId: row.service_id,
    roomId: row.room_id,
    startsAt: row.starts_at,
    durationMin: row.duration_min,
    priceKop: row.price_kop,
    addons: parseAddonPicks(row.addons),
    status,
    attended: row.attended === null ? null : flag('appointments', row.id, 'attended', row.attended),
    reminder,
    reminderAt: row.reminder_at,
  };
};
export const appointmentRow = (item: Appointment): AppointmentRow => ({
  id: item.id,
  patient_id: item.patientId,
  service_id: item.serviceId,
  room_id: item.roomId,
  starts_at: item.startsAt,
  duration_min: item.durationMin,
  price_kop: item.priceKop,
  addons: JSON.stringify(item.addons),
  status: item.status,
  attended: item.attended === null ? null : item.attended ? 1 : 0,
  reminder: item.reminder,
  reminder_at: item.reminderAt,
});

export const closureOf = (row: ClosureRow): Closure => {
  const from = day('closures', row.id, 'date_from', row.date_from);
  const to = day('closures', row.id, 'date_to', row.date_to);
  if (row.start === null && row.end === null) {
    return { id: row.id, roomId: row.room_id, kind: 'days', from, to };
  }
  if (row.start === null || row.end === null || from !== to) {
    throw bad('closures', row.id, 'time', `${row.start}-${row.end}`);
  }
  return { id: row.id, roomId: row.room_id, kind: 'time', day: from, start: row.start, end: row.end };
};
export const closureRow = (closure: Closure): ClosureRow =>
  closure.kind === 'days'
    ? { id: closure.id, room_id: closure.roomId, date_from: closure.from, date_to: closure.to, start: null, end: null }
    : {
        id: closure.id,
        room_id: closure.roomId,
        date_from: closure.day,
        date_to: closure.day,
        start: closure.start,
        end: closure.end,
      };
