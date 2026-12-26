import { NEW_ROOM_BREAK, NEW_ROOM_HOURS } from '@/config';
import { lookup } from '@/data/lookup';
import type { ClinicState, ClockTime, Room, Weekday } from '@/data/types';
import type { RoomColorKey } from '@/theme/tokens';

import { WEEKDAYS } from '@/data/types';

// A room while it is edited (10.1–10.4): its name, colour, hours of each weekday and the daily break,
// saved into the settings at once.

export type DayHours = { start: ClockTime; end: ClockTime };

export type RoomDraft = {
  name: string;
  color: RoomColorKey;
  /** A weekday missing here is a day off. */
  hours: Readonly<Partial<Record<Weekday, DayHours>>>;
  dailyBreak: DayHours | null;
};

export const ROOM_COLORS: readonly RoomColorKey[] = ['blue', 'teal', 'purple', 'orange', 'pink', 'green'];

const WORKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5];

/** The draft of a room as it is saved now. */
export const roomDraftOf = (clinic: ClinicState, room: Room): RoomDraft => {
  const hours: Partial<Record<Weekday, DayHours>> = {};
  for (const item of clinic.workingHours) {
    if (item.roomId === room.id) hours[item.weekday] = { start: item.start, end: item.end };
  }
  const found = clinic.dailyBreaks.find(({ roomId }) => roomId === room.id);
  return {
    name: room.name,
    color: room.color,
    hours,
    dailyBreak: found ? { start: found.start, end: found.end } : null,
  };
};

/** A new room: the first colour no room has yet, and the usual hours of the prototype (10.1). */
export const newRoomDraft = (rooms: readonly Room[]): RoomDraft => ({
  name: '',
  color: ROOM_COLORS.find((color) => !rooms.some((room) => room.color === color)) ?? 'blue',
  hours: Object.fromEntries(WORKDAYS.map((day) => [day, { ...NEW_ROOM_HOURS }])),
  dailyBreak: { ...NEW_ROOM_BREAK },
});

const ordered = ({ start, end }: DayHours): boolean => start < end;

/** Every working day and the break end after they start. */
export const hoursValid = (draft: RoomDraft): boolean =>
  WEEKDAYS.every((day) => {
    const hours = draft.hours[day];
    return hours === undefined || ordered(hours);
  }) &&
  (draft.dailyBreak === null || ordered(draft.dailyBreak));

/** Whether the hours or the break differ from the saved ones. */
export const hoursChanged = (before: RoomDraft, after: RoomDraft): boolean =>
  JSON.stringify([WEEKDAYS.map((day) => before.hours[day] ?? null), before.dailyBreak]) !==
  JSON.stringify([WEEKDAYS.map((day) => after.hours[day] ?? null), after.dailyBreak]);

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
        const kept = clinic.dailyBreaks.find((item) => item.roomId === roomId && item.weekday === weekday);
        return draft.dailyBreak && draft.hours[weekday]
          ? [{ id: kept?.id ?? newId(), roomId, weekday, ...draft.dailyBreak }]
          : [];
      }),
    ],
  };
};

/** Where the editor of a room starts: a new room ("new") or the room as saved. */
export const initialRoomDraft = (clinic: ClinicState, roomId: string): RoomDraft =>
  roomId === 'new' ? newRoomDraft(clinic.rooms) : roomDraftOf(clinic, lookup(clinic.rooms, roomId, 'room'));
