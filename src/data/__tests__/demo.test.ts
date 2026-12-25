import { describe, expect, it } from '@jest/globals';

import { dayKeyOf, formatTime, isoWeekdayOf } from '@/format/date';

import { DEMO_NOW, demoCallsOn, demoData, demoDataOn, demoActiveCall } from '../demo';
import { msToNextMinute } from '../clock';

/** The visits that start within their room's hours. */
const inHours = (data: typeof demoData): string[] =>
  data.appointments
    .filter(({ roomId, startsAt }) =>
      data.workingHours.some(
        (hours) =>
          hours.roomId === roomId &&
          hours.weekday === isoWeekdayOf(dayKeyOf(startsAt)) &&
          hours.start <= formatTime(startsAt) &&
          formatTime(startsAt) < hours.end,
      ),
    )
    .map(({ id }) => id);

describe('demoDataOn', () => {
  it('is the demo itself on the demo day', () => {
    expect(demoDataOn('2026-12-15')).toBe(demoData);
  });

  it('moves every visit by the same days at the same time, and turns the hours with the weekdays', () => {
    const moved = demoDataOn('2026-12-25');
    const first = demoData.appointments[0];
    const firstMoved = moved.appointments[0];
    if (!first || !firstMoved) throw new Error('The demo has visits');
    expect(formatTime(firstMoved.startsAt)).toBe(formatTime(first.startsAt));
    expect(moved.appointments.filter(({ startsAt }) => dayKeyOf(startsAt) === '2026-12-25')).toHaveLength(
      demoData.appointments.filter(({ startsAt }) => dayKeyOf(startsAt) === '2026-12-15').length,
    );
    expect(inHours(moved)).toEqual(inHours(demoData));
    expect(inHours(moved).length).toBeGreaterThan(0);
    // Friday 25 December now has the hours the demo Tuesday had.
    expect(moved.workingHours.filter(({ weekday }) => weekday === 5)).toHaveLength(
      demoData.workingHours.filter(({ weekday }) => weekday === 2).length,
    );
  });

  it('keeps one id per room and weekday, so the local database takes the moved hours', () => {
    const idOf = new Map(demoData.workingHours.map((item) => [`${item.roomId}-${item.weekday}`, item.id]));
    const moved = demoDataOn('2026-12-25').workingHours;
    expect(new Set(moved.map(({ id }) => id)).size).toBe(moved.length);
    for (const item of moved) {
      const before = idOf.get(`${item.roomId}-${item.weekday}`);
      if (before !== undefined) expect(item.id).toBe(before);
    }
  });

  it('moves the reminder calls with their visits', () => {
    const moved = demoDataOn('2026-12-14');
    const reminded = moved.appointments.filter(({ reminderAt }) => reminderAt !== null);
    expect(reminded.length).toBeGreaterThan(0);
    expect(reminded.every(({ reminderAt }) => reminderAt === '2026-12-14T10:15:00+02:00')).toBe(true);
  });
});

describe('demoCallsOn', () => {
  it('keeps the call on the line 01:24 before 10:15 of the day', () => {
    expect(demoCallsOn(dayKeyOf(DEMO_NOW)).activeCall).toEqual(demoActiveCall);
    expect(demoCallsOn('2026-12-25').activeCall.startedAt).toBe('2026-12-25T10:13:36+02:00');
  });
});

describe('msToNextMinute', () => {
  it('waits for the next turn of the minute', () => {
    expect(msToNextMinute(Date.UTC(2026, 11, 25, 8, 0, 0))).toBe(60_000);
    expect(msToNextMinute(Date.UTC(2026, 11, 25, 8, 0, 59, 500))).toBe(500);
  });
});
