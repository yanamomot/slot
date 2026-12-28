import { NEW_ROOM_BREAK, NEW_ROOM_HOURS } from '@/config';
import { lookup } from '@/data/lookup';
import { addMinutesToClock, minutesOf } from '@/features/booking/slots';
import type { ClinicState, ClockTime, Room, Weekday } from '@/data/types';
import type { RoomColorKey } from '@/theme/tokens';

import { WEEKDAYS } from '@/data/types';

import { WEEKDAY_SHORT } from './hoursText';

// A room while it is edited (10.1–10.4): its name, colour, hours of each weekday and the breaks of
// each working day, saved into the settings at once.

export type DayHours = { start: ClockTime; end: ClockTime };

export type RoomDraft = {
  name: string;
  color: RoomColorKey;
  /** A weekday missing here is a day off. */
  hours: Readonly<Partial<Record<Weekday, DayHours>>>;
  /** The breaks of each working day, earliest first; a weekday missing here has none. */
  breaks: Readonly<Partial<Record<Weekday, readonly DayHours[]>>>;
};

/** What a copy of one day takes to the other days. */
export type CopyWhat = { hours: boolean; breaks: boolean };

export const ROOM_COLORS: readonly RoomColorKey[] = ['blue', 'teal', 'purple', 'orange', 'pink', 'green'];

const WORKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5];

const byStart = (a: DayHours, b: DayHours) => a.start.localeCompare(b.start);

/** The draft of a room as it is saved now. Breaks of a day off mean nothing, so they are left out. */
export const roomDraftOf = (clinic: ClinicState, room: Room): RoomDraft => {
  const hours: Partial<Record<Weekday, DayHours>> = {};
  for (const item of clinic.workingHours) {
    if (item.roomId === room.id) hours[item.weekday] = { start: item.start, end: item.end };
  }
  const breaks: Partial<Record<Weekday, DayHours[]>> = {};
  for (const item of clinic.dailyBreaks) {
    if (item.roomId !== room.id || !hours[item.weekday]) continue;
    breaks[item.weekday] = [...(breaks[item.weekday] ?? []), { start: item.start, end: item.end }].sort(byStart);
  }
  return { name: room.name, color: room.color, hours, breaks };
};

/** A new room: the first colour no room has yet, and the usual hours and break of the prototype (10.1). */
export const newRoomDraft = (rooms: readonly Room[]): RoomDraft => ({
  name: '',
  color: ROOM_COLORS.find((color) => !rooms.some((room) => room.color === color)) ?? 'blue',
  hours: Object.fromEntries(WORKDAYS.map((day) => [day, { ...NEW_ROOM_HOURS }])),
  breaks: Object.fromEntries(WORKDAYS.map((day) => [day, [{ ...NEW_ROOM_BREAK }]])),
});

const ordered = ({ start, end }: DayHours): boolean => start < end;

/** Which breaks of a day cannot stay, in the order of the draft: one that ends before it starts, falls
 * outside the day's hours or overlaps another. Every break of a day off is wrong. */
export const breakFaults = (draft: RoomDraft, day: Weekday): boolean[] => {
  const hours = draft.hours[day];
  const breaks = draft.breaks[day] ?? [];
  return breaks.map(
    (item, index) =>
      !hours ||
      !ordered(item) ||
      item.start < hours.start ||
      item.end > hours.end ||
      breaks.some((other, at) => at !== index && other.start < item.end && item.start < other.end),
  );
};

/** A working day's own hours end before they start (its breaks have `breakFaults`). */
export const hoursFault = (draft: RoomDraft, day: Weekday): boolean => {
  const hours = draft.hours[day];
  return hours !== undefined && !ordered(hours);
};

/** A day's hours end after they start, and none of its breaks is wrong (`breakFaults`). */
export const dayValid = (draft: RoomDraft, day: Weekday): boolean =>
  !hoursFault(draft, day) && !breakFaults(draft, day).some(Boolean);

/** Why the hours cannot be kept yet: the days with a time marked red. Null when every day is valid. */
export const hoursBlocker = (draft: RoomDraft): string | null => {
  const days = WEEKDAYS.filter((day) => !dayValid(draft, day));
  return days.length === 0
    ? null
    : `Виправте час, позначений червоним: ${days.map((day) => WEEKDAY_SHORT[day]).join(', ')}`;
};

const weekOf = (draft: RoomDraft) =>
  JSON.stringify(WEEKDAYS.map((day) => [draft.hours[day] ?? null, draft.breaks[day] ?? []]));

/** Whether the hours or the breaks differ from the saved ones. */
export const hoursChanged = (before: RoomDraft, after: RoomDraft): boolean => weekOf(before) !== weekOf(after);

/** Whether leaving the editor now would lose something typed or picked. */
export const roomChanged = (before: RoomDraft, after: RoomDraft): boolean =>
  before.name.trim() !== after.name.trim() || before.color !== after.color || hoursChanged(before, after);

const withDay = (
  draft: RoomDraft,
  day: Weekday,
  hours: DayHours | undefined,
  breaks: readonly DayHours[] | undefined,
): RoomDraft => {
  const nextHours = { ...draft.hours };
  const nextBreaks = { ...draft.breaks };
  if (hours) nextHours[day] = hours;
  else delete nextHours[day];
  if (hours && breaks && breaks.length > 0) nextBreaks[day] = breaks;
  else delete nextBreaks[day];
  return { ...draft, hours: nextHours, breaks: nextBreaks };
};

/** The day with new hours; its breaks stay, and may then fall outside them (`dayValid`). */
export const setHours = (draft: RoomDraft, day: Weekday, hours: DayHours): RoomDraft =>
  withDay(draft, day, hours, draft.breaks[day]);

/** The day with one break changed. The list keeps its order while the break is edited, so the row being
 * changed does not jump away; it is put in time order when saved. */
export const setBreak = (draft: RoomDraft, day: Weekday, index: number, item: DayHours): RoomDraft =>
  withDay(
    draft,
    day,
    draft.hours[day],
    (draft.breaks[day] ?? []).map((old, at) => (at === index ? item : old)),
  );

/** A day off: its hours and breaks go. */
export const setDayOff = (draft: RoomDraft, day: Weekday): RoomDraft => withDay(draft, day, undefined, undefined);

/** What a working day had when «Зробити вихідним» took it, so «+ Години» can give it back. */
export type ClosedDay = { hours: DayHours; breaks: readonly DayHours[] };

/** The day's hours and breaks as they are now; undefined for a day off. */
export const closedDayOf = (draft: RoomDraft, day: Weekday): ClosedDay | undefined => {
  const hours = draft.hours[day];
  return hours ? { hours, breaks: draft.breaks[day] ?? [] } : undefined;
};

/** A day off made a working day ("+ Години"): what it had before «Зробити вихідним» on this screen, or
 * the hours and breaks of the working day before it, or the usual hours with no break. */
export const openDay = (draft: RoomDraft, day: Weekday, closed?: ClosedDay): RoomDraft => {
  if (closed) return withDay(draft, day, closed.hours, closed.breaks);
  const before = [...WEEKDAYS].reverse().find((item) => item < day && draft.hours[item]);
  const hours = before === undefined ? undefined : draft.hours[before];
  return hours
    ? withDay(draft, day, hours, before === undefined ? undefined : draft.breaks[before])
    : withDay(draft, day, { ...NEW_ROOM_HOURS }, undefined);
};

const BREAK_MINUTES = minutesOf(NEW_ROOM_BREAK.end) - minutesOf(NEW_ROOM_BREAK.start);

/** A new break of the usual length: the first one of a day at the usual time, a next one right after
 * the last break, so it shows at the end of the list; else in the first gap of the day. A day with no
 * room for one is left as it is. */
export const addBreak = (draft: RoomDraft, day: Weekday): RoomDraft => {
  const hours = draft.hours[day];
  if (!hours) return draft;
  const breaks = draft.breaks[day] ?? [];
  const fits = (start: ClockTime) => {
    const end = addMinutesToClock(start, BREAK_MINUTES);
    return start >= hours.start && end <= hours.end && breaks.every((item) => end <= item.start || item.end <= start);
  };
  const last = breaks.at(-1);
  const gaps = [hours.start, ...breaks.map((item) => item.end)].sort();
  const start = [...(last ? [last.end] : [NEW_ROOM_BREAK.start]), ...gaps].find(fits);
  return start === undefined
    ? draft
    : withDay(draft, day, hours, [...breaks, { start, end: addMinutesToClock(start, BREAK_MINUTES) }].sort(byStart));
};

export const removeBreak = (draft: RoomDraft, day: Weekday, index: number): RoomDraft =>
  withDay(
    draft,
    day,
    draft.hours[day],
    (draft.breaks[day] ?? []).filter((_, at) => at !== index),
  );

/** Whether a day can take a copy: breaks alone need a working day to go to. */
export const copyAllowed = (draft: RoomDraft, to: Weekday, what: CopyWhat): boolean =>
  what.hours || draft.hours[to] !== undefined;

/** One day's hours and/or breaks put in place of those of the days picked (not added to them). A day off
 * that gets breaks alone stays off. */
export const copyDay = (draft: RoomDraft, from: Weekday, to: readonly Weekday[], what: CopyWhat): RoomDraft =>
  to
    .filter((day) => day !== from && copyAllowed(draft, day, what))
    .reduce(
      (next, day) =>
        withDay(
          next,
          day,
          what.hours ? draft.hours[from] : next.hours[day],
          what.breaks ? draft.breaks[from] : next.breaks[day],
        ),
      draft,
    );

/** The settings with the room saved from its draft (a new room is added at the end). A day or a break
 * the room already has keeps its row id; a new one gets an id from `newId`. */
export const withRoom = (clinic: ClinicState, roomId: string, draft: RoomDraft, newId: () => string): ClinicState => {
  const existing = clinic.rooms.find(({ id }) => id === roomId);
  const room: Room = { id: roomId, name: draft.name.trim(), color: draft.color, hidden: existing?.hidden ?? false };
  return {
    ...clinic,
    rooms: existing ? clinic.rooms.map((item) => (item.id === roomId ? room : item)) : [...clinic.rooms, room],
    workingHours: [
      ...clinic.workingHours.filter((item) => item.roomId !== roomId),
      ...WEEKDAYS.flatMap((weekday) => {
        const hours = draft.hours[weekday];
        const kept = clinic.workingHours.find((item) => item.roomId === roomId && item.weekday === weekday);
        return hours ? [{ id: kept?.id ?? newId(), roomId, weekday, ...hours }] : [];
      }),
    ],
    dailyBreaks: [
      ...clinic.dailyBreaks.filter((item) => item.roomId !== roomId),
      ...WEEKDAYS.flatMap((weekday) => {
        // The rows a weekday already has are used again in their order, so an unchanged day sends nothing.
        const kept = clinic.dailyBreaks
          .filter((item) => item.roomId === roomId && item.weekday === weekday)
          .sort(byStart);
        return (draft.hours[weekday] ? [...(draft.breaks[weekday] ?? [])].sort(byStart) : []).map((item, index) => ({
          id: kept[index]?.id ?? newId(),
          roomId,
          weekday,
          ...item,
        }));
      }),
    ],
  };
};

/** Where the editor of a room starts: a new room ("new") or the room as saved. */
export const initialRoomDraft = (clinic: ClinicState, roomId: string): RoomDraft =>
  roomId === 'new' ? newRoomDraft(clinic.rooms) : roomDraftOf(clinic, lookup(clinic.rooms, roomId, 'room'));
