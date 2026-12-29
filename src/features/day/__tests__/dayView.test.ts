import { describe, expect, it } from '@jest/globals';

import * as demo from '@/data/demo';
import type { Closure } from '@/data/types';
import { formatTime, type DayKey } from '@/format/date';

import {
  buildDayView,
  isClosedDay,
  isDayOffWithoutVisits,
  nextWorkingDay,
  roomFilterAfter,
  type DayView,
} from '../dayView';
import { demoId } from '@/data/demoIds';

const data = { ...demo, now: demo.DEMO_NOW };

const names = (view: DayView, section: 'past') => view[section].map((row) => row.patient.name);
const upcomingTimes = (view: DayView) =>
  view.upcoming.map((item) => {
    if (item.kind === 'group') return formatTime(item.group.startsAt);
    return item.kind === 'break' ? `break ${item.item.start}` : `closed ${item.item.span?.start ?? 'whole'}`;
  });

describe('the room filter after a booking or a move', () => {
  const endo = demoId('room-endo');
  const inEndo = demo.appointments.filter(({ roomId }) => roomId === endo).map(({ id }) => id);
  const elsewhere = demo.appointments.filter(({ roomId }) => roomId !== endo).map(({ id }) => id);

  it('stays while the saved visits are in the filtered room', () => {
    expect(roomFilterAfter(endo, new Set(inEndo.slice(0, 2)), demo.appointments)).toBe(endo);
  });

  it('goes back to «Усі» when a saved visit would be hidden', () => {
    const placed = new Set([...inEndo.slice(0, 1), ...elsewhere.slice(0, 1)]);
    expect(roomFilterAfter(endo, placed, demo.appointments)).toBeNull();
  });

  it('keeps «Усі»', () => {
    expect(roomFilterAfter(null, new Set(elsewhere), demo.appointments)).toBeNull();
  });
});

describe('buildDayView on the demo day at 10:15 (2.1)', () => {
  const view = buildDayView(data, '2026-12-15', null);

  it('counts nine visits and three that are over', () => {
    expect(view.kind).toBe('today');
    expect(view.total).toBe(9);
    expect(names(view, 'past')).toEqual(['Коваль Ірина', 'Мельник Петро', 'Бондар Оксана Іванівна']);
  });

  it('shows 10:00 as now with both rooms, endoscopy first', () => {
    expect(view.current).toHaveLength(1);
    expect(view.current[0]?.rows.map((row) => row.patient.name)).toEqual(['Шевчук Андрій', 'Кравець Ніна']);
  });

  it('lists the later groups and the ultrasound break in time order', () => {
    expect(upcomingTimes(view)).toEqual(['11:30', '12:00', 'break 12:30', '14:30']);
    expect(view.minutesToNext).toBe(75);
  });

  it('keeps the visits of one room only when filtered, the total stays', () => {
    const endoscopy = buildDayView(data, '2026-12-15', demoId('room-endo'));
    expect(endoscopy.total).toBe(9);
    expect(endoscopy.hidden).toBeGreaterThan(0);
    expect(view.hidden).toBe(0);
    expect(upcomingTimes(endoscopy)).toEqual(['11:30', '12:00']);
  });
});

describe('other days', () => {
  it('shows every visit of a past day as past (7.6)', () => {
    const view = buildDayView(data, '2026-12-14', null);
    expect(view.kind).toBe('past');
    expect(view.past).toHaveLength(5);
    expect(view.upcoming).toEqual([]);
  });

  it('shows a future day without now and next labels', () => {
    const view = buildDayView(data, '2026-12-16', null);
    expect(view.kind).toBe('future');
    expect(view.current).toEqual([]);
    expect(view.minutesToNext).toBeNull();
    expect(view.upcoming.filter((item) => item.kind === 'group')).toHaveLength(7);
  });

  it('counts the visits of other rooms when the chosen room has none', () => {
    const appointments = data.appointments.filter((item) => item.roomId !== demoId('room-us'));
    const filtered = buildDayView({ ...data, appointments }, '2026-12-16', demoId('room-us'));
    expect(filtered.upcoming).toEqual([]);
    expect(filtered.hidden).toBe(filtered.total);
    expect(filtered.total).toBeGreaterThan(0);
  });

  it('has nothing on an empty working day (7.5)', () => {
    const view = buildDayView(data, '2026-12-18', null);
    expect(view.total).toBe(0);
    expect(view.upcoming).toEqual([]);
  });

  it('shows no break on an empty day when the room with the break is chosen', () => {
    expect(buildDayView(data, '2026-12-18', demoId('room-us')).upcoming).toEqual([]);
  });

  it('closes Sunday only', () => {
    expect(isClosedDay(data, '2026-12-20')).toBe(true);
    expect(isClosedDay(data, '2026-12-19')).toBe(false);
  });

  it('closes a day closed for every room, but not one closed for an hour or for one room', () => {
    const closed = (closure: Closure) => isClosedDay({ ...data, closures: [closure] }, '2026-12-18');
    expect(closed({ id: 'c', roomId: null, kind: 'days', from: '2026-12-17', to: '2026-12-18' })).toBe(true);
    expect(closed({ id: 'c', roomId: null, kind: 'time', day: '2026-12-18', start: '08:00', end: '12:00' })).toBe(
      false,
    );
    expect(closed({ id: 'c', roomId: demoId('room-us'), kind: 'days', from: '2026-12-18', to: '2026-12-18' })).toBe(
      false,
    );
  });

  it('finds the next working day after a holiday longer than a week', () => {
    const closures: Closure[] = [{ id: 'c', roomId: null, kind: 'days', from: '2026-12-16', to: '2026-12-31' }];
    // The closure moved or cancelled the visits it covered.
    expect(nextWorkingDay({ ...data, closures, appointments: [] }, '2026-12-15')).toBe('2027-01-01');
  });

  it('finds no working day when no room works', () => {
    expect(nextWorkingDay({ ...data, rooms: [] }, '2026-12-15')).toBeNull();
  });

  it('counts a hidden room only on the days it still has visits', () => {
    const usRoom = demoId('room-us');
    const rooms = data.rooms.map((room) => ({ ...room, hidden: room.id === usRoom }));
    const workingHours = data.workingHours.filter((hours) => hours.roomId === usRoom);
    const booked = data.appointments.find((item) => item.roomId === usRoom && item.startsAt > data.now);
    if (!booked) throw new Error('The demo data has no coming ultrasound visit');
    const day = booked.startsAt.slice(0, 10);
    const hidden = { ...data, rooms, workingHours };
    expect(isClosedDay({ ...hidden, appointments: [booked] }, day)).toBe(false);
    expect(isClosedDay({ ...hidden, appointments: [] }, day)).toBe(true);
    expect(nextWorkingDay({ ...hidden, appointments: [booked] }, '2026-12-14')).toBe(day);
  });

  it('counts a day off with a visit booked by hand as a day of the reminder calls', () => {
    const template = data.appointments[0];
    if (!template) throw new Error('The demo data has no visit');
    const sunday = { ...template, status: 'active' as const, startsAt: '2026-12-20T10:00:00+02:00' };
    expect(nextWorkingDay({ ...data, appointments: [sunday] }, '2026-12-19')).toBe('2026-12-20');
  });

  it('shows no break of a hidden room', () => {
    const rooms = data.rooms.map((room) => (room.id === demoId('room-us') ? { ...room, hidden: true } : room));
    expect(upcomingTimes(buildDayView({ ...data, rooms }, '2026-12-15', null))).not.toContain('break 12:30');
  });
});

describe('closed time (row 11)', () => {
  const hour: Closure = {
    id: 'hour',
    roomId: demoId('room-us'),
    kind: 'time',
    day: '2026-12-15',
    start: '13:30',
    end: '14:00',
  };

  it('puts a closed hour among the visits in time order', () => {
    const view = buildDayView({ ...data, closures: [hour] }, '2026-12-15', null);
    expect(upcomingTimes(view)).toEqual(['11:30', '12:00', 'break 12:30', 'closed 13:30', '14:30']);
    expect(view.closedWhole).toBe(false);
  });

  it('shows it on a day without visits, in its room or in all, not in another room', () => {
    const closures: Closure[] = [{ ...hour, day: '2026-12-18' }];
    const on = (roomId: string | null) => upcomingTimes(buildDayView({ ...data, closures }, '2026-12-18', roomId));
    expect(on(null)).toEqual(['closed 13:30']);
    expect(on(demoId('room-us'))).toEqual(['closed 13:30']);
    expect(on(demoId('room-endo'))).toEqual([]);
  });

  it('drops a closed hour of today once it is over, and any on a past day', () => {
    const over: Closure[] = [{ ...hour, start: '08:00', end: '09:00' }];
    expect(upcomingTimes(buildDayView({ ...data, closures: over }, '2026-12-15', null))).not.toContain('closed 08:00');
    const gone: Closure[] = [{ ...hour, day: '2026-12-14' }];
    expect(buildDayView({ ...data, closures: gone }, '2026-12-14', null).upcoming).toEqual([]);
  });

  it('knows a day off, when no shown room works on that weekday', () => {
    const offDay = (day: DayKey, shown: string | null) => buildDayView(data, day, shown).dayOff;
    const sunday = '2026-12-20';
    expect(data.workingHours.some(({ weekday }) => weekday === 7)).toBe(false);
    expect(offDay(sunday, null)).toBe(true);
    expect(offDay('2026-12-15', null)).toBe(false);
    expect(offDay('2026-12-14', null)).toBe(false);
  });

  it('knows a day closed whole in every shown room', () => {
    const closed = (roomId: string | null, shown: string | null) =>
      buildDayView(
        { ...data, closures: [{ id: 'c', roomId, kind: 'days', from: '2026-12-18', to: '2026-12-18' }] },
        '2026-12-18',
        shown,
      );
    expect(closed(null, null).closedWhole).toBe(true);
    expect(upcomingTimes(closed(null, null))).toEqual(['closed whole']);
    expect(closed(demoId('room-us'), null).closedWhole).toBe(false);
    expect(closed(demoId('room-us'), demoId('room-us')).closedWhole).toBe(true);
  });
});

describe('a day off that has visits (7.4)', () => {
  const roomIds = new Set(data.rooms.map((room) => room.id));
  // No room works on any weekday: what a new day off does to every past date of it.
  const off = { ...data, workingHours: data.workingHours.filter((hours) => !roomIds.has(hours.roomId)) };

  it('stays open in the viewing calendar while it has an active visit, past or to come', () => {
    expect(isClosedDay(off, '2026-12-14')).toBe(true);
    expect(isDayOffWithoutVisits(off, '2026-12-14')).toBe(false);
    expect(isDayOffWithoutVisits(off, '2026-12-16')).toBe(false);
  });

  it('is struck out once it has no active visit', () => {
    const cancelled = data.appointments.map((item) => ({ ...item, status: 'cancelled' as const }));
    expect(isDayOffWithoutVisits({ ...off, appointments: cancelled }, '2026-12-14')).toBe(true);
    expect(isDayOffWithoutVisits({ ...off, appointments: [] }, '2026-12-14')).toBe(true);
  });

  it('leaves a working day without visits open', () => {
    expect(isDayOffWithoutVisits({ ...data, appointments: [] }, '2026-12-19')).toBe(false);
  });
});
