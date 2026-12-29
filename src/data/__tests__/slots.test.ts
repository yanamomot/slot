import { describe, expect, it, jest } from '@jest/globals';

import { DEMO_NOW, appointments, closures, dailyBreaks, workingHours } from '@/data/demo';

import { ceilToStep, freeTimes, hoursOf, nearestFree, noFreeReason, overlapsWith, type ScheduleData } from '../slots';
import { demoId } from '@/data/demoIds';
import type { ClockTime } from '@/data/types';
import { isoAt, type DayKey } from '@/format/date';

const data = { appointments, dailyBreaks, workingHours, closures };
const TODAY = '2026-12-15';

describe('free time', () => {
  it('steps by the length of the procedure from the opening and from every busy end (2.4)', () => {
    expect(freeTimes(data, demoId('room-endo'), TODAY, 30, DEMO_NOW)).toEqual(['11:00', '12:45', '13:15']);
  });

  it('steps on from the end of a visit booked by hand off the steps, not from the opening', () => {
    const [first] = appointments;
    if (!first) throw new Error('The demo has visits');
    const byHand = { ...first, roomId: demoId('room-us'), startsAt: isoAt('2026-12-21', '09:10'), durationMin: 20 };
    const day = { ...data, appointments: [byHand] };
    expect(freeTimes(day, demoId('room-us'), '2026-12-21', 20, DEMO_NOW).slice(0, 3)).toEqual([
      '09:30',
      '09:50',
      '10:10',
    ]);
  });

  it('keeps the second procedure off the first one of the same patient and off the break (2.5)', () => {
    expect(freeTimes(data, demoId('room-us'), TODAY, 20, DEMO_NOW, [{ start: '11:00', end: '11:30' }])).toEqual([
      '10:20',
      '10:40',
      '11:45',
      '12:05',
      '13:30',
      '13:50',
      '14:10',
      '14:50',
      '15:10',
      '15:30',
    ]);
  });

  it('gives a whole free day from its opening, and nothing on a day the room does not work', () => {
    expect(freeTimes(data, demoId('room-endo'), '2026-12-17', 45, DEMO_NOW)).toEqual([
      '08:00',
      '08:45',
      '09:30',
      '10:15',
      '11:00',
      '11:45',
      '12:30',
      '13:15',
    ]);
    expect(freeTimes(data, demoId('room-endo'), '2026-12-20', 30, DEMO_NOW)).toEqual([]);
    expect(freeTimes(data, demoId('room-us'), '2026-12-19', 20, DEMO_NOW)).toEqual([]);
  });

  it('counts a visit in the room it was booked in, not the room its procedure is in now', () => {
    const [sample] = appointments;
    if (!sample) throw new Error('No demo visit');
    // A gastroscopy booked before the procedure moved: it still takes the ultrasound room.
    const visit = {
      ...sample,
      id: 'apt-moved-service',
      serviceId: demoId('svc-gastro'),
      roomId: demoId('room-us'),
      startsAt: '2026-12-17T09:00:00+02:00',
      durationMin: 30,
      status: 'active' as const,
    };
    const withVisit = { ...data, appointments: [...appointments, visit] };
    expect(freeTimes(withVisit, demoId('room-endo'), '2026-12-17', 45, DEMO_NOW)).toEqual(
      freeTimes(data, demoId('room-endo'), '2026-12-17', 45, DEMO_NOW),
    );
    expect(freeTimes(withVisit, demoId('room-us'), '2026-12-17', 30, DEMO_NOW)).not.toContain('09:00');
    expect(freeTimes(data, demoId('room-us'), '2026-12-17', 30, DEMO_NOW)).toContain('09:00');
  });

  it('drops the times already gone', () => {
    expect(freeTimes(data, demoId('room-endo'), '2026-12-14', 30, DEMO_NOW)).toEqual([]);
  });
});

describe('why a day has no free time (4.3)', () => {
  const endo = demoId('room-endo');
  const EVENING = '2026-12-15T23:00:00+02:00';

  it('says the room does not work that day', () => {
    expect(noFreeReason(data, endo, '2026-12-20', 30, DEMO_NOW)).toBe('closed');
  });

  it('says the service does not fit the working hours, whatever is booked', () => {
    expect(noFreeReason(data, endo, '2026-12-17', 1000, DEMO_NOW)).toBe('too_long');
  });

  it('says today’s free times have passed', () => {
    expect(noFreeReason(data, endo, TODAY, 30, EVENING)).toBe('passed');
  });

  const sample = appointments[0];
  if (!sample) throw new Error('The demo has no visits');
  // One visit of another patient over the whole day of the room.
  const booked = (day: DayKey) => ({
    ...data,
    appointments: [
      ...appointments,
      {
        ...sample,
        id: 'a-all-day',
        roomId: endo,
        status: 'active' as const,
        startsAt: isoAt(day, '00:00'),
        durationMin: 1439,
      },
    ],
  });

  it('says all is taken when no time fits between the visits', () => {
    expect(noFreeReason(booked('2026-12-17'), endo, '2026-12-17', 30, DEMO_NOW)).toBe('full');
  });

  it('says the patient is busy when the room has free time only while the patient is on other visits', () => {
    const all = [{ start: '00:00', end: '23:59' }] as const;
    expect(noFreeReason(data, endo, '2026-12-17', 30, DEMO_NOW, all)).toBe('patient_busy');
    // Today, after the free time has gone by, the patient's visits change nothing.
    expect(noFreeReason(data, endo, TODAY, 30, EVENING, all)).toBe('passed');
  });

  const shut = (day: string, start: ClockTime, end: ClockTime) => ({
    ...data,
    closures: [{ id: 'c-time', roomId: endo, kind: 'time' as const, day, start, end }],
  });

  it('says the time is closed when a closure by hand leaves no room, with or without visits', () => {
    expect(noFreeReason(shut('2026-12-17', '00:00', '23:55'), endo, '2026-12-17', 30, DEMO_NOW)).toBe('blocked');
    expect(noFreeReason(shut(TODAY, '00:00', '23:55'), endo, TODAY, 30, EVENING)).toBe('blocked');
    // The gap left before the closure is shorter than the service.
    expect(noFreeReason(shut('2026-12-17', '08:15', '23:55'), endo, '2026-12-17', 30, DEMO_NOW)).toBe('blocked');
  });

  it('says all is taken when a closure leaves room that the visits fill', () => {
    const day = '2026-12-17';
    expect(
      noFreeReason({ ...shut(day, '12:00', '23:55'), appointments: booked(day).appointments }, endo, day, 30, DEMO_NOW),
    ).toBe('full');
  });
});

describe('breaks by weekday', () => {
  const MONDAY = '2026-12-21';
  const TUESDAY = '2026-12-22';
  const endo = demoId('room-endo');
  const breaks = [
    { id: 'b1', roomId: endo, weekday: 1, start: '10:00', end: '10:30' },
    { id: 'b2', roomId: endo, weekday: 1, start: '12:00', end: '12:30' },
  ] as const;
  const withBreaks = { ...data, appointments: [], dailyBreaks: breaks };

  it('keeps every break of a weekday busy, and free time resumes at a break end', () => {
    const monday = freeTimes(withBreaks, endo, MONDAY, 30, DEMO_NOW);
    expect(monday).not.toContain('10:00');
    expect(monday).not.toContain('12:00');
    expect(monday).toContain('10:30');
    expect(monday).toContain('12:30');
  });

  it('leaves another weekday free', () => {
    const tuesday = freeTimes(withBreaks, endo, TUESDAY, 30, DEMO_NOW);
    expect(tuesday).toContain('10:00');
    expect(tuesday).toContain('12:00');
  });
});

describe('nearest free time', () => {
  it('finds the first time from now on', () => {
    expect(nearestFree(data, demoId('room-endo'), 30, TODAY, DEMO_NOW)).toEqual({ day: TODAY, time: '11:00' });
  });

  it('goes on to the next working day when a day is full', () => {
    expect(nearestFree(data, demoId('room-endo'), 60, TODAY, '2026-12-15T13:30:00+02:00')).toEqual({
      day: '2026-12-16',
      time: '08:30',
    });
  });

  it('gives up only for a room with no working hours', () => {
    expect(nearestFree({ ...data, workingHours: [] }, demoId('room-endo'), 30, TODAY, DEMO_NOW)).toBeNull();
  });
});

describe('overlaps of a time picked by hand (4.2)', () => {
  it('names the visit it would overlap', () => {
    const hit = overlapsWith(data, demoId('room-endo'), TODAY, { start: '12:10', end: '12:40' });
    expect(hit.map(({ id }) => id)).toEqual([demoId('apt-5')]);
    expect(overlapsWith(data, demoId('room-us'), TODAY, { start: '12:40', end: '13:00' })).toEqual([]);
  });
});

describe('closures (row 11)', () => {
  const closedDays = {
    ...data,
    closures: [{ id: 'cl-1', roomId: demoId('room-us'), kind: 'days', from: '2026-12-22', to: '2026-12-26' } as const],
  };
  const closedTime = {
    ...data,
    closures: [{ id: 'cl-2', roomId: null, kind: 'time', day: '2026-12-17', start: '09:00', end: '13:00' } as const],
  };

  it('takes a day closed whole out of the working days of that room only', () => {
    expect(hoursOf(closedDays, demoId('room-us'), '2026-12-23')).toBeUndefined();
    expect(hoursOf(closedDays, demoId('room-us'), '2026-12-28')).toBeDefined();
    expect(hoursOf(closedDays, demoId('room-endo'), '2026-12-23')).toBeDefined();
  });

  it('keeps visits out of closed time of every room', () => {
    expect(freeTimes(closedTime, demoId('room-endo'), '2026-12-17', 60, DEMO_NOW)).toEqual(['08:00', '13:00']);
    expect(freeTimes(closedTime, demoId('room-us'), '2026-12-17', 60, DEMO_NOW)).toEqual(['13:30', '14:30']);
  });
});

describe('a time on the wheel step', () => {
  it('keeps a time already on the step', () => {
    expect(ceilToStep('09:35', 5)).toBe('09:35');
  });

  it('moves a time off the step to the next one, so it never lands on the visit before it', () => {
    expect(ceilToStep('09:37', 5)).toBe('09:40');
    expect(ceilToStep('09:58', 5)).toBe('10:00');
  });

  it('stays on the last step of the day instead of passing midnight', () => {
    expect(ceilToStep('23:58', 5)).toBe('23:55');
  });
});

describe('a procedure longer than every working day', () => {
  it('counts the breaks: a procedure longer than each stretch between them looks at no day', () => {
    const data: ScheduleData = {
      workingHours: [{ id: 'h', roomId: 'r', weekday: 2, start: '09:00', end: '15:00' }],
      dailyBreaks: [{ id: 'b', roomId: 'r', weekday: 2, start: '12:00', end: '12:30' }],
      appointments: [],
      closures: [],
    };
    const visitsOn = jest.fn(() => []);
    expect(nearestFree(data, 'r', 181, '2026-12-15', '2026-12-15T08:00:00+02:00', () => [], visitsOn)).toBeNull();
    expect(visitsOn).not.toHaveBeenCalled();
    expect(nearestFree(data, 'r', 180, '2026-12-15', '2026-12-15T08:00:00+02:00')).toEqual({
      day: '2026-12-15',
      time: '09:00',
    });
  });

  it('has no nearest time, and no day is looked at', () => {
    const data: ScheduleData = {
      workingHours: [{ id: 'h', roomId: 'r', weekday: 2, start: '09:00', end: '10:00' }],
      dailyBreaks: [],
      appointments: [],
      closures: [],
    };
    const visitsOn = jest.fn(() => []);
    expect(nearestFree(data, 'r', 61, '2026-12-15', '2026-12-15T08:00:00+02:00', () => [], visitsOn)).toBeNull();
    expect(visitsOn).not.toHaveBeenCalled();
    expect(nearestFree(data, 'r', 60, '2026-12-15', '2026-12-15T08:00:00+02:00')).toEqual({
      day: '2026-12-15',
      time: '09:00',
    });
  });
});

describe('days the clocks change (Europe/Kyiv)', () => {
  it.each([
    ['spring forward', '2027-03-28'],
    ['fall back', '2026-10-25'],
  ])('offers wall-clock times on the Sunday of the %s', (_change, sunday) => {
    const open = {
      ...data,
      appointments: [],
      workingHours: [{ id: 'sun', roomId: demoId('room-endo'), weekday: 7 as const, start: '09:00', end: '10:00' }],
    };
    expect(freeTimes(open, demoId('room-endo'), sunday, 30, '2026-10-01T10:00:00+03:00')).toEqual(['09:00', '09:30']);
  });
});
