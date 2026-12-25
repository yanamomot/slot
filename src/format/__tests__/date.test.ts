import { describe, expect, it } from '@jest/globals';

import {
  addDaysToKey,
  addDaysToMoment,
  daysBetweenKeys,
  addMonthsToKey,
  dayKeyOf,
  formatAt,
  isoAt,
  formatDayAccusative,
  formatDayTitle,
  formatDuration,
  formatMonthTitle,
  formatShortDate,
  formatTime,
  isDayKey,
  formatWeekRange,
  formatWeekdayShort,
  isoWeekdayOf,
  minutesBetween,
  monthGrid,
  weekOf,
} from '../date';

describe('clinic dates', () => {
  it('accepts only days that exist', () => {
    expect(isDayKey('2026-12-15')).toBe(true);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(isDayKey('2026-02-31')).toBe(false);
    expect(isDayKey('2026-13-01')).toBe(false);
    expect(isDayKey('15.12.2026')).toBe(false);
  });

  it('takes the calendar day in Kyiv, not in UTC', () => {
    expect(dayKeyOf('2026-12-15T23:30:00Z')).toBe('2026-12-16');
    expect(dayKeyOf('2026-07-01T21:30:00Z')).toBe('2026-07-02');
  });

  it('formats times in Kyiv in winter and summer', () => {
    expect(formatTime('2026-12-15T08:00:00Z')).toBe('10:00');
    expect(formatTime('2026-07-01T07:00:00Z')).toBe('10:00');
  });

  it('writes days the way the prototype does', () => {
    expect(formatDayTitle('2026-12-15')).toBe('Вівторок, 15\u00A0грудня');
    expect(formatDayTitle('2026-12-18')).toBe('П’ятниця, 18\u00A0грудня');
    expect(formatShortDate('2026-12-16')).toBe('Ср, 16\u00A0грудня');
    expect(formatWeekdayShort('2026-12-14')).toBe('Пн');
    expect(formatMonthTitle('2026-12')).toBe('Грудень 2026');
    expect(formatDayAccusative('2026-12-18')).toBe('п’ятницю, 18\u00A0грудня');
    expect(formatDayAccusative('2026-12-16')).toBe('середу, 16\u00A0грудня');
  });

  it('builds the Monday-first week and its title', () => {
    const week = weekOf('2026-12-15');
    expect(week).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
    expect(formatWeekRange(week)).toBe('14\u00A0– 20\u00A0грудня');
    expect(formatWeekRange(weekOf('2026-12-30'))).toBe('28\u00A0грудня\u00A0– 3\u00A0січня');
  });

  it('counts weekdays, days and months', () => {
    expect(isoWeekdayOf('2026-12-20')).toBe(7);
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonthsToKey('2026-12', 1)).toBe('2027-01');
    expect(addMonthsToKey('2026-12', -1)).toBe('2026-11');
  });

  it('lays December 2026 out from Monday with empty cells around it', () => {
    const grid = monthGrid('2026-12');
    expect(grid[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(grid).toHaveLength(5);
    expect(grid[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  });

  it('writes durations', () => {
    expect(minutesBetween('2026-12-15T10:15:00+02:00', '2026-12-15T11:30:00+02:00')).toBe(75);
    expect(formatDuration(75)).toBe('1\u00A0год 15\u00A0хв');
    expect(formatDuration(45)).toBe('45\u00A0хв');
    expect(formatDuration(120)).toBe('2\u00A0год');
  });
});

describe('formatAt', () => {
  it('puts "об" before the hours read with a vowel', () => {
    expect(formatAt('11:00')).toBe('об\u00A011:00');
    expect(formatAt('01:30')).toBe('об\u00A001:30');
    expect(formatAt('09:40')).toBe('о\u00A009:40');
    expect(formatAt('12:45')).toBe('о\u00A012:45');
  });
});

describe('isoAt', () => {
  it('keeps the clinic offset of the day, winter and summer', () => {
    expect(isoAt('2026-12-15', '11:00')).toBe('2026-12-15T11:00:00+02:00');
    expect(isoAt('2026-07-01', '09:30')).toBe('2026-07-01T09:30:00+03:00');
  });
});

describe('daysBetweenKeys', () => {
  it('counts calendar days both ways, across months and summer time', () => {
    expect(daysBetweenKeys('2026-12-15', '2026-12-25')).toBe(10);
    expect(daysBetweenKeys('2026-12-15', '2026-12-14')).toBe(-1);
    expect(daysBetweenKeys('2026-03-28', '2026-03-30')).toBe(2);
  });
});

describe('addDaysToMoment', () => {
  it('keeps the wall-clock time and seconds, with the offset of the new day', () => {
    expect(addDaysToMoment('2026-12-15T10:13:36+02:00', 10)).toBe('2026-12-25T10:13:36+02:00');
    expect(addDaysToMoment('2026-12-15T09:00:00+02:00', -1)).toBe('2026-12-14T09:00:00+02:00');
    expect(addDaysToMoment('2026-03-28T09:00:00+02:00', 2)).toBe('2026-03-30T09:00:00+03:00');
  });

  it('takes a moment in UTC, as the cloud gives it', () => {
    expect(addDaysToMoment('2026-12-15T08:00:00Z', 1)).toBe('2026-12-16T10:00:00+02:00');
  });
});
