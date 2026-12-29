import { describe, expect, it } from '@jest/globals';

import { appointments, closures, dailyBreaks, DEMO_NOW, patients, services, workingHours } from '@/data/demo';
import { demoId } from '@/data/demoIds';

import { initialManualTime, manualClashes, manualTimeView, type ManualTime } from '../manualTime';

const data = { appointments, dailyBreaks, workingHours, closures };
const TODAY = '2026-12-15';
const koval = demoId('pt-koval');
// Коваль had a gastroscopy today 08:00–08:30; the time below is set in the ultrasound room.
const at = (start: string, end: string, rest: Partial<ManualTime> = {}): ManualTime => ({
  roomId: demoId('room-us'),
  day: TODAY,
  time: { start, end },
  patientId: koval,
  picked: [],
  ...rest,
});

describe('a time set by hand and the patient', () => {
  it("names the patient's saved visit in another room", () => {
    expect(manualClashes(data, at('08:15', '08:35')).patient).toEqual([
      { serviceId: demoId('svc-gastro'), start: '08:00', end: '08:30' },
    ]);
  });

  it('does not count a visit that only touches the time, or a person not in the records', () => {
    expect(manualClashes(data, at('08:30', '08:50')).patient).toEqual([]);
    expect(manualClashes(data, at('08:15', '08:35', { patientId: null })).patient).toEqual([]);
  });

  it('names a visit in the same room only among the room visits', () => {
    const clashes = manualClashes(data, at('08:15', '08:35', { roomId: demoId('room-endo') }));
    expect(clashes.patient).toEqual([]);
    expect(clashes.room.map(({ patientId }) => patientId)).toContain(koval);
  });

  it('lists picked procedures and saved visits in time order', () => {
    const picked = [{ serviceId: demoId('svc-colono'), start: '08:20', end: '09:00' }];
    expect(manualClashes(data, at('08:15', '08:35', { picked })).patient.map(({ start }) => start)).toEqual([
      '08:00',
      '08:20',
    ]);
  });
});

describe('a time set by hand and the schedule of the room', () => {
  const scheduleOf = (start: string, end: string, rest: Partial<ManualTime> = {}) =>
    manualClashes(data, at(start, end, { patientId: null, ...rest })).schedule;
  const endo = demoId('room-endo');

  it('says nothing inside the working time', () => {
    expect(scheduleOf('10:00', '10:20')).toEqual([]);
  });

  it('says the time is before the opening or past the closing', () => {
    expect(scheduleOf('03:00', '03:30', { roomId: endo })).toEqual([
      '03:00–03:30 виходить за робочий час кабінету (08:00–14:00).',
    ]);
    expect(scheduleOf('13:45', '14:15', { roomId: endo })).toEqual([
      '13:45–14:15 виходить за робочий час кабінету (08:00–14:00).',
    ]);
  });

  it('names a break', () => {
    expect(scheduleOf('12:20', '12:40')).toEqual(['12:20–12:40 накладається на перерву (12:30–13:30).']);
  });

  it('names closed time', () => {
    const closed = [
      { id: 'c', roomId: null, kind: 'time' as const, day: TODAY, start: '10:00', end: '11:00', reason: null },
    ];
    expect(manualClashes({ ...data, closures: closed }, at('10:30', '10:50')).schedule).toEqual([
      '10:30–10:50 накладається на закритий час (10:00–11:00).',
    ]);
  });

  it('says the room is closed that day, or does not work', () => {
    const closed = [{ id: 'c', roomId: null, kind: 'days' as const, from: TODAY, to: TODAY, reason: null }];
    expect(manualClashes({ ...data, closures: closed }, at('10:00', '10:20')).schedule).toEqual([
      'Цього дня кабінет закритий.',
    ]);
    // Sunday.
    expect(scheduleOf('10:00', '10:20', { day: '2026-12-20' })).toEqual(['Цього дня кабінет не працює.']);
  });
});

describe('the screen of a time set by hand', () => {
  const full = { ...data, patients, services };
  const request = {
    roomId: demoId('room-endo'),
    day: TODAY,
    durationMin: 30,
    patientId: koval,
    patientName: 'Коваль Ірина',
    picked: [],
    now: DEMO_NOW,
  };

  it('says whose visits of the room the time runs over', () => {
    expect(manualTimeView(full, { ...request, start: '12:00' })).toMatchObject({
      end: '12:30',
      future: true,
      others: [expect.stringMatching(/^[^ ]+ \([^,]+, \d\d:\d\d–\d\d:\d\d\)$/)],
    });
  });

  it("says what the patient has then, before the room's schedule", () => {
    const view = manualTimeView(full, {
      ...request,
      roomId: demoId('room-us'),
      start: '11:00',
      picked: [{ serviceId: demoId('svc-colono'), start: '10:50', end: '11:35' }],
    });
    expect(view.sentences).toEqual(['У цей час у Коваль колоноскопія (10:50–11:35).']);
  });

  it('refuses a time gone by', () => {
    expect(manualTimeView(full, { ...request, start: '10:00' }).future).toBe(false);
  });

  it('counts the exact current minute as gone by, and the next mark as ahead', () => {
    const now = '2026-12-15T12:00:00+02:00';
    expect(manualTimeView(full, { ...request, now, start: '12:00' }).future).toBe(false);
    expect(manualTimeView(full, { ...request, now, start: '12:05' }).future).toBe(true);
  });

  it('warns about a time that ends after midnight, without refusing it', () => {
    expect(manualTimeView(full, { ...request, start: '23:45', durationMin: 45 })).toEqual({
      end: '24:30',
      future: true,
      others: [],
      sentences: ['23:45–24:30 виходить за робочий час кабінету (08:00–14:00).'],
    });
  });

  it('names a visit running past midnight to a time set over it', () => {
    const [visit] = appointments;
    if (!visit) throw new Error('The demo day needs a visit');
    const late = {
      ...visit,
      patientId: koval,
      serviceId: demoId('svc-gastro'),
      roomId: demoId('room-endo'),
      startsAt: '2026-12-15T23:45:00+02:00',
      durationMin: 45,
      status: 'active' as const,
    };
    expect(manualTimeView({ ...full, appointments: [late] }, { ...request, start: '23:50' }).others).toEqual([
      'Коваль (гастроскопія, 23:45–24:30)',
    ]);
  });

  it('starts the wheels on the next mark after the time picked, else the opening, else the first wheel', () => {
    expect(initialManualTime('09:37', '08:00')).toBe('09:40');
    expect(initialManualTime(undefined, '08:00')).toBe('08:00');
    expect(initialManualTime(undefined, undefined)).toBe('00:00');
  });
});
