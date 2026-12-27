import { lookup } from '@/data/lookup';
import type { Appointment, ClockTime, Closure, DailyBreak, Patient, Room, Service, WorkingHours } from '@/data/types';
import { appointmentsOfDay, endOf, startOf } from '@/data/visit';
import { hoursOf } from '@/features/booking/slots';
import { NEAREST_FREE_SEARCH_DAYS } from '@/config';
import { addDaysToKey, dayKeyOf, isoWeekdayOf, MS_PER_MINUTE, momentOf, type DayKey } from '@/format/date';

// How a day is shown: which visits are over, which are on now, what comes next and when the
// rooms are on a break. This is display logic only; free slots are the schedule logic of stage 5.

export type DayRow = {
  appointment: Appointment;
  patient: Patient;
  service: Service;
  room: Room;
};

/** Visits that start at the same minute, shown in one card. */
export type TimeGroup = {
  startsAt: string;
  rows: DayRow[];
};

export type BreakItem = {
  room: Room;
  start: ClockTime;
  end: ClockTime;
};

export type UpcomingItem = { kind: 'group'; group: TimeGroup } | { kind: 'break'; item: BreakItem };

export type DayKind = 'past' | 'today' | 'future';

export type DayView = {
  kind: DayKind;
  /** Active visits of the day in every room, whatever the filter. */
  total: number;
  /** Finished visits (today) or all of them (a past day). */
  past: DayRow[];
  /** Groups with a visit going on right now. */
  current: TimeGroup[];
  /** Later groups and breaks in time order. */
  upcoming: UpcomingItem[];
  /** Minutes from now to the first later group, today only. */
  minutesToNext: number | null;
};

export type DayData = {
  now: string;
  rooms: readonly Room[];
  services: readonly Service[];
  patients: readonly Patient[];
  appointments: readonly Appointment[];
  dailyBreaks: readonly DailyBreak[];
  workingHours: readonly WorkingHours[];
  closures: readonly Closure[];
};

type RowData = Pick<DayData, 'patients' | 'services' | 'rooms'>;

const rowOf = (data: RowData, appointment: Appointment): DayRow => ({
  appointment,
  patient: lookup(data.patients, appointment.patientId, 'patient'),
  service: lookup(data.services, appointment.serviceId, 'service'),
  room: lookup(data.rooms, appointment.roomId, 'room'),
});

/** One visit with its patient, procedure and room (the visit card, 5.1). */
export const visitRow = (data: RowData & Pick<DayData, 'appointments'>, appointmentId: string): DayRow =>
  rowOf(data, lookup(data.appointments, appointmentId, 'appointment'));

/** The active visits of a day in time order, rooms in their settings order within a minute. */
export const rowsOfDay = (data: DayData, day: DayKey): DayRow[] => {
  const roomOrder = new Map(data.rooms.map((room, index) => [room.id, index]));
  const orderOf = (roomId: string): number => {
    const order = roomOrder.get(roomId);
    if (order === undefined) throw new Error(`No room ${roomId}`);
    return order;
  };
  return appointmentsOfDay(data.appointments, day)
    .filter((appointment) => appointment.status === 'active')
    .map((appointment) => rowOf(data, appointment))
    .sort((a, b) => startOf(a.appointment) - startOf(b.appointment) || orderOf(a.room.id) - orderOf(b.room.id));
};

const groupByStart = (rows: readonly DayRow[]): TimeGroup[] => {
  const groups: TimeGroup[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && new Date(last.startsAt).getTime() === startOf(row.appointment)) {
      last.rows.push(row);
    } else {
      groups.push({ startsAt: row.appointment.startsAt, rows: [row] });
    }
  }
  return groups;
};

const hasVisitIn = (data: DayData, day: DayKey, roomId: string): boolean =>
  appointmentsOfDay(data.appointments, day).some((item) => item.status === 'active' && item.roomId === roomId);

// A room on a day off, or closed for the whole day, does not work; a closed hour leaves the day open. A
// hidden room works only on the days it still has visits.
const isWorkingDay = (data: DayData, day: DayKey): boolean =>
  data.rooms.some(
    (room) => hoursOf(data, room.id, day) !== undefined && (!room.hidden || hasVisitIn(data, day, room.id)),
  );

/** A day no room works: struck out on the week strip and in the month calendar. */
export const isClosedDay = (data: DayData, day: DayKey): boolean => !isWorkingDay(data, day);

/** The first day after this one on which some room works or someone is booked (the day of the reminder
 * calls): a visit booked by hand on a day off needs its call too. A holiday closure can span weeks, so
 * the search goes as far as the search for free time does. Null when there is no such day: a first run
 * before any room has hours (K7), or a phone not yet restored. */
export const nextWorkingDay = (data: DayData, day: DayKey): DayKey | null => {
  for (let offset = 1; offset <= NEAREST_FREE_SEARCH_DAYS; offset += 1) {
    const candidate = addDaysToKey(day, offset);
    if (isWorkingDay(data, candidate) || data.rooms.some((room) => hasVisitIn(data, candidate, room.id)))
      return candidate;
  }
  return null;
};

export const buildDayView = (data: DayData, day: DayKey, roomId: string | null): DayView => {
  const today = dayKeyOf(data.now);
  const kind: DayKind = day < today ? 'past' : day === today ? 'today' : 'future';
  const allRows = rowsOfDay(data, day);
  const rows = roomId === null ? allRows : allRows.filter((row) => row.room.id === roomId);
  const now = new Date(data.now).getTime();

  // A past day lists every visit; a day without visits shows the empty state (7.5), breaks included.
  if (kind === 'past' || rows.length === 0) {
    return { kind, total: allRows.length, past: rows, current: [], upcoming: [], minutesToNext: null };
  }

  const groups = groupByStart(rows);
  const isOver = (group: TimeGroup) => kind === 'today' && group.rows.every((row) => endOf(row.appointment) <= now);
  const isOn = (group: TimeGroup) =>
    kind === 'today' && !isOver(group) && group.rows.some((row) => startOf(row.appointment) <= now);

  const past = groups.filter(isOver).flatMap((group) => group.rows);
  const current = groups.filter(isOn);
  const later = groups.filter((group) => !isOver(group) && !isOn(group));

  const breaks: UpcomingItem[] = data.dailyBreaks
    .filter((item) => (roomId === null ? !lookup(data.rooms, item.roomId, 'room').hidden : item.roomId === roomId))
    .filter((item) => item.weekday === isoWeekdayOf(day))
    .filter((item) => hoursOf(data, item.roomId, day) !== undefined)
    .filter((item) => kind === 'future' || momentOf(day, item.end).getTime() > now)
    .map((item) => ({
      kind: 'break',
      item: { room: lookup(data.rooms, item.roomId, 'room'), start: item.start, end: item.end },
    }));

  const timeOf = (item: UpcomingItem) =>
    item.kind === 'group' ? new Date(item.group.startsAt).getTime() : momentOf(day, item.item.start).getTime();
  const upcoming = [...later.map((group): UpcomingItem => ({ kind: 'group', group })), ...breaks].sort(
    (a, b) => timeOf(a) - timeOf(b),
  );

  const firstLater = later[0];
  const minutesToNext =
    kind === 'today' && firstLater ? Math.ceil((new Date(firstLater.startsAt).getTime() - now) / MS_PER_MINUTE) : null;

  return { kind, total: allRows.length, past, current, upcoming, minutesToNext };
};
