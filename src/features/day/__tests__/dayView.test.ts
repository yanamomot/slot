import { describe, expect, it } from '@jest/globals';

import * as demo from '@/data/demo';
import { formatTime } from '@/format/date';

import { buildDayView, isClosedDay, type DayView } from '../dayView';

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
    const endoscopy = buildDayView(data, '2026-12-15', 'room-endo');
    expect(endoscopy.total).toBe(9);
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

  it('has nothing on an empty working day (7.5)', () => {
    const view = buildDayView(data, '2026-12-18', null);
    expect(view.total).toBe(0);
    expect(view.upcoming).toEqual([]);
  });

  it('shows no break on an empty day when the room with the break is chosen', () => {
    expect(buildDayView(data, '2026-12-18', 'room-us').upcoming).toEqual([]);
  });

  it('closes Sunday only', () => {
    expect(isClosedDay(data, '2026-12-20')).toBe(true);
    expect(isClosedDay(data, '2026-12-19')).toBe(false);
  });
});
