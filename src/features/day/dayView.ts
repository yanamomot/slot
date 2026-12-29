import { lookup } from '@/data/lookup';
import type { Appointment, ClockTime, Closure, DailyBreak, Patient, Room, Service, WorkingHours } from '@/data/types';
import { appointmentsOfDay, hasStarted, isOver, startOf } from '@/data/visit';
import { closuresOf, hoursOf } from '@/data/slots';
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

/** Time closed by hand (row 11): a part of the day or, with no `span`, the whole of it. */
export type ClosureItem = {
  id: string;
  /** Null: every room. */
  room: Room | null;
  span: { start: ClockTime; end: ClockTime } | null;
};

export type UpcomingItem =
  { kind: 'group'; group: TimeGroup } | { kind: 'break'; item: BreakItem } | { kind: 'closure'; item: ClosureItem };

export type DayKind = 'past' | 'today' | 'future';

export type DayView = {
  kind: DayKind;
  /** Active visits of the day in every room, whatever the filter. */
  total: number;
  /** How many of them the room filter leaves out. */
  hidden: number;
  /** Every shown room that works on this weekday is closed for the whole day (today and later). */
  closedWhole: boolean;
  /** No shown room works on this weekday at all (today and later): a day off, not a free day. */
  dayOff: boolean;
  /** Finished visits (today) or all of them (a past day). */
  past: DayRow[];
  /** Groups with a visit going on right now. */
  current: TimeGroup[];
  /** Later groups, breaks and closed time in time order; a day without visits keeps only the closed time. */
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

/** A day no room works: it takes no booking, so it is struck out where a day is chosen for one. */
export const isClosedDay = (data: DayData, day: DayKey): boolean => !isWorkingDay(data, day);

/** A day struck out where days are only looked at: no room works and no one is booked. A day off with
 * visits (booked by hand, or before the weekday became a day off) stays open. */
export const isDayOffWithoutVisits = (data: DayData, day: DayKey): boolean =>
  isClosedDay(data, day) && !appointmentsOfDay(data.appointments, day).some((item) => item.status === 'active');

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

/** The closed time of a day in the shown rooms that would otherwise work on it (today, what is not over
 * yet), and whether that leaves none of them open at all. */
const closuresOfDay = (
  data: DayData,
  day: DayKey,
  roomId: string | null,
): { items: ClosureItem[]; closedWhole: boolean; dayOff: boolean } => {
  const weekday = isoWeekdayOf(day);
  const shown = data.rooms.filter((room) => (roomId === null ? !room.hidden : room.id === roomId));
  const working = shown.filter((room) =>
    data.workingHours.some((hours) => hours.roomId === room.id && hours.weekday === weekday),
  );
  const found = new Map(working.flatMap((room) => closuresOf(data, room.id, day)).map((item) => [item.id, item]));
  const now = new Date(data.now).getTime();
  const items = [...found.values()]
    .filter((closure) => closure.kind === 'days' || momentOf(day, closure.end).getTime() > now)
    .map((closure) => ({
      id: closure.id,
      room: closure.roomId === null ? null : lookup(data.rooms, closure.roomId, 'room'),
      span: closure.kind === 'days' ? null : { start: closure.start, end: closure.end },
    }));
  const closedWhole = working.length > 0 && working.every((room) => hoursOf(data, room.id, day) === undefined);
  return { items, closedWhole, dayOff: shown.length > 0 && working.length === 0 };
};

export const buildDayView = (data: DayData, day: DayKey, roomId: string | null): DayView => {
  const today = dayKeyOf(data.now);
  const kind: DayKind = day < today ? 'past' : day === today ? 'today' : 'future';
  const allRows = rowsOfDay(data, day);
  const rows = roomId === null ? allRows : allRows.filter((row) => row.room.id === roomId);
  const hidden = allRows.length - rows.length;
  const now = new Date(data.now).getTime();

  const { items, closedWhole, dayOff } =
    kind === 'past' ? { items: [], closedWhole: false, dayOff: false } : closuresOfDay(data, day, roomId);
  const closures: UpcomingItem[] = items.map((item) => ({ kind: 'closure', item }));

  // A past day lists every visit; a day without visits shows the empty state (7.5) without breaks, but with
  // the closed time: an empty day would otherwise read as free.
  if (kind === 'past' || rows.length === 0) {
    return {
      kind,
      total: allRows.length,
      hidden,
      closedWhole,
      dayOff,
      past: rows,
      current: [],
      upcoming: closures,
      minutesToNext: null,
    };
  }

  const groups = groupByStart(rows);
  const isPast = (group: TimeGroup) => kind === 'today' && group.rows.every((row) => isOver(row.appointment, now));
  const isOn = (group: TimeGroup) =>
    kind === 'today' && !isPast(group) && group.rows.some((row) => hasStarted(row.appointment, now));

  const past = groups.filter(isPast).flatMap((group) => group.rows);
  const current = groups.filter(isOn);
  const later = groups.filter((group) => !isPast(group) && !isOn(group));

  const breaks: UpcomingItem[] = data.dailyBreaks
    .filter((item) => (roomId === null ? !lookup(data.rooms, item.roomId, 'room').hidden : item.roomId === roomId))
    .filter((item) => item.weekday === isoWeekdayOf(day))
    .filter((item) => hoursOf(data, item.roomId, day) !== undefined)
    .filter((item) => kind === 'future' || momentOf(day, item.end).getTime() > now)
    .map((item) => ({
      kind: 'break',
      item: { room: lookup(data.rooms, item.roomId, 'room'), start: item.start, end: item.end },
    }));

  // Closed for the whole day has no time of its own and goes first.
  const timeOf = (item: UpcomingItem): number => {
    if (item.kind === 'group') return new Date(item.group.startsAt).getTime();
    const start = item.kind === 'break' ? item.item.start : (item.item.span?.start ?? '00:00');
    return momentOf(day, start).getTime();
  };
  const upcoming = [...later.map((group): UpcomingItem => ({ kind: 'group', group })), ...breaks, ...closures].sort(
    (a, b) => timeOf(a) - timeOf(b),
  );

  const firstLater = later[0];
  const minutesToNext =
    kind === 'today' && firstLater ? Math.ceil((new Date(firstLater.startsAt).getTime() - now) / MS_PER_MINUTE) : null;

  return { kind, total: allRows.length, hidden, closedWhole, dayOff, past, current, upcoming, minutesToNext };
};

/** The room filter once visits were booked or moved: back to all rooms if one of them would be hidden. */
export const roomFilterAfter = (
  roomId: string | null,
  placed: ReadonlySet<string>,
  appointments: readonly Appointment[],
): string | null => (appointments.some((item) => placed.has(item.id) && item.roomId !== roomId) ? null : roomId);
