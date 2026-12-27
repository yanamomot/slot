import { describe, expect, it } from '@jest/globals';

import { appointments, rooms } from '@/data/demo';
import { NBSP } from '@/format/text';

import {
  closeBlocker,
  closureLine,
  closureOf,
  comingClosures,
  daysBetween,
  hasVisitsBetween,
  rangeText,
} from '../closures';
import { demoId } from '@/data/demoIds';

const draft = {
  room: demoId('room-us'),
  mode: 'days' as const,
  day: '2026-12-16',
  start: '12:00',
  end: '13:00',
  from: '2026-12-22',
  to: '2026-12-26',
};

describe('closures (row 11)', () => {
  it('writes a range of days the short way', () => {
    expect(rangeText('2026-12-22', '2026-12-26')).toBe(`22–26${NBSP}грудня`);
    expect(rangeText('2026-12-30', '2027-01-02')).toBe(`30${NBSP}грудня – 2${NBSP}січня`);
    expect(rangeText('2026-12-22', '2026-12-22')).toBe(`22${NBSP}грудня`);
    expect(daysBetween('2026-12-22', '2026-12-26')).toBe(5);
  });

  it('saves a draft as a closure of days or of a part of a day', () => {
    expect(closureOf(draft, 'c1')).toEqual({
      id: 'c1',
      roomId: demoId('room-us'),
      kind: 'days',
      from: '2026-12-22',
      to: '2026-12-26',
    });
    expect(closureOf({ ...draft, room: 'all', mode: 'time' }, 'c2')).toEqual({
      id: 'c2',
      roomId: null,
      kind: 'time',
      day: '2026-12-16',
      start: '12:00',
      end: '13:00',
    });
    expect(() => closureOf({ ...draft, room: null }, 'c3')).toThrow('needs a room');
  });

  it('lists the closures not over yet, the soonest first', () => {
    const days = closureOf(draft, 'c1');
    const time = closureOf({ ...draft, room: 'all', mode: 'time' }, 'c2');
    const over = { ...time, id: 'c3', day: '2026-12-10' };
    expect(comingClosures([days, over, time], '2026-12-15').map(({ id }) => id)).toEqual(['c2', 'c1']);
    expect(closureLine(days, rooms)).toBe(`УЗІ${NBSP}· 22–26${NBSP}грудня`);
  });
});

describe('closeBlocker', () => {
  it('asks for a room first, then for a part of a day that ends after it starts', () => {
    expect(closeBlocker({ ...draft, room: null })).toBe('Виберіть кабінет');
    expect(closeBlocker({ ...draft, mode: 'time', end: '12:00' })).toBe('Час «до» має бути пізніше за час «з»');
  });

  it('lets a complete draft through, days whatever the hours say', () => {
    expect(closeBlocker({ ...draft, end: '11:00' })).toBeNull();
    expect(closeBlocker({ ...draft, room: 'all', mode: 'time' })).toBeNull();
  });
});

describe('hasVisitsBetween', () => {
  const [sample] = appointments;
  if (!sample) throw new Error('The demo data has visits');
  const at = { ...sample, roomId: demoId('room-us'), status: 'active' as const, startsAt: '2026-12-23T23:30:00+02:00' };

  it('counts both edge days by the clinic’s clock', () => {
    expect(hasVisitsBetween([at], null, '2026-12-23', '2026-12-23')).toBe(true);
    expect(hasVisitsBetween([at], null, '2026-12-22', '2026-12-23')).toBe(true);
    expect(hasVisitsBetween([at], null, '2026-12-24', '2026-12-26')).toBe(false);
    expect(hasVisitsBetween([at], null, '2026-12-20', '2026-12-22')).toBe(false);
  });

  it('looks at the chosen room and leaves out cancelled visits', () => {
    expect(hasVisitsBetween([at], demoId('room-us'), '2026-12-23', '2026-12-23')).toBe(true);
    expect(hasVisitsBetween([at], demoId('room-endo'), '2026-12-23', '2026-12-23')).toBe(false);
    expect(hasVisitsBetween([{ ...at, status: 'cancelled' }], null, '2026-12-23', '2026-12-23')).toBe(false);
  });
});
