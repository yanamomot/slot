import { describe, expect, it } from '@jest/globals';

import { appointments, closures, dailyBreaks, workingHours } from '@/data/demo';
import { demoId } from '@/data/demoIds';

import { manualClashes, type ManualTime } from '../manualTime';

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
