import { lookup } from '@/data/lookup';
import type { Appointment, Closure, Room } from '@/data/types';
import { startOf } from '@/data/visit';
import { addDaysToKey, formatDayMonth, formatShortDate, momentOf, type DayKey } from '@/format/date';
import { joinWithDots, NBSP } from '@/format/text';

import type { CloseDraft } from './closeDraft';

// Texts and shapes of closed time (row 11). Room names are not declined: "кабінет «УЗІ»".

/** "22–26 грудня", "30 грудня – 2 січня", "22 грудня". */
export const rangeText = (from: DayKey, to: DayKey): string => {
  if (from === to) return formatDayMonth(from);
  const [fromDay, ...fromMonth] = formatDayMonth(from).split(NBSP);
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${fromDay}–${formatDayMonth(to)}`
    : `${[fromDay, ...fromMonth].join(NBSP)} – ${formatDayMonth(to)}`;
};

/** Days from one day to another, both counted. */
export const daysBetween = (from: DayKey, to: DayKey): number => {
  let count = 1;
  for (let day = from; day < to; day = addDaysToKey(day, 1)) count += 1;
  return count;
};

/** Whether a room (null: any room) has an active visit in a range of days, both counted. Compares
 * instants, so the time zone is worked out once per edge and not once per visit. */
export const hasVisitsBetween = (
  appointments: readonly Appointment[],
  roomId: string | null,
  from: DayKey,
  to: DayKey,
): boolean => {
  const first = momentOf(from, '00:00').getTime();
  const end = momentOf(addDaysToKey(to, 1), '00:00').getTime();
  return appointments.some((item) => {
    if (item.status !== 'active' || (roomId !== null && item.roomId !== roomId)) return false;
    const start = startOf(item);
    return first <= start && start < end;
  });
};

/** "кабінет «УЗІ»" or "усі кабінети", for the middle of a sentence. */
export const roomsText = (room: Room | null): string => (room ? `кабінет «${room.name}»` : 'усі кабінети');

/** What is still missing before a draft can be closed; null when it can. */
export const closeBlocker = (draft: CloseDraft): string | null => {
  if (draft.room === null) return 'Виберіть кабінет';
  return draft.mode === 'time' && draft.start >= draft.end ? 'Час «до» має бути пізніше за час «з»' : null;
};

/** What a draft closes, as it is saved. */
export const closureOf = (draft: CloseDraft, id: string): Closure => {
  if (draft.room === null) throw new Error('A closure needs a room or all of them');
  const roomId = draft.room === 'all' ? null : draft.room;
  return draft.mode === 'days'
    ? { id, roomId, kind: 'days', from: draft.from, to: draft.to }
    : { id, roomId, kind: 'time', day: draft.day, start: draft.start, end: draft.end };
};

/** When a closure is: "22–26 грудня" or "Ср, 16 грудня, 12:00–13:00". */
export const closureWhen = (closure: Closure): string =>
  closure.kind === 'days'
    ? rangeText(closure.from, closure.to)
    : `${formatShortDate(closure.day)}, ${closure.start}–${closure.end}`;

/** A line of the list of closures: "УЗІ · 22–26 грудня". */
export const closureLine = (closure: Closure, rooms: readonly Room[]): string =>
  joinWithDots(
    closure.roomId === null ? 'Усі кабінети' : lookup(rooms, closure.roomId, 'room').name,
    closureWhen(closure),
  );

/** Closures that are not over yet, the soonest first. */
export const comingClosures = (closures: readonly Closure[], today: DayKey): Closure[] =>
  closures
    .filter((closure) => (closure.kind === 'days' ? closure.to : closure.day) >= today)
    .sort((a, b) => (a.kind === 'days' ? a.from : a.day).localeCompare(b.kind === 'days' ? b.from : b.day));
