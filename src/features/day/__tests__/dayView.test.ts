import { describe, expect, it } from '@jest/globals';

import * as demo from '@/data/demo';
import type { Closure } from '@/data/types';
import { formatTime } from '@/format/date';

import { buildDayView, isClosedDay, nextWorkingDay, type DayView } from '../dayView';
import { demoId } from '@/data/demoIds';

const data = { ...demo, now: demo.DEMO_NOW };

const names = (view: DayView, section: 'past') => view[section].map((row) => row.patient.name);
const upcomingTimes = (view: DayView) =>
  view.upcoming.map((item) => (item.kind === 'group' ? formatTime(item.group.startsAt) : `break ${item.item.start}`));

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
    expect(nextWorkingDay({ ...data, closures }, '2026-12-15')).toBe('2027-01-01');
  });

  it('finds no working day when no room works', () => {
    expect(nextWorkingDay({ ...data, rooms: [] }, '2026-12-15')).toBeNull();
  });

  it('shows no break of a hidden room', () => {
    const rooms = data.rooms.map((room) => (room.id === demoId('room-us') ? { ...room, hidden: true } : room));
    expect(upcomingTimes(buildDayView({ ...data, rooms }, '2026-12-15', null))).not.toContain('break 12:30');
  });
});
