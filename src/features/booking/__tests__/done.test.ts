import { describe, expect, it } from '@jest/globals';

import { patients, rooms, services } from '@/data/demo';
import type { Appointment } from '@/data/types';

import { doneView, sayOnPhone } from '../done';
import { demoId } from '@/data/demoIds';

const visit = (startsAt: string): Appointment => ({
  id: startsAt,
  patientId: demoId('pt-koval'),
  serviceId: demoId('svc-gastro'),
  roomId: demoId('room-endo'),
  startsAt,
  durationMin: 30,
  priceKop: 180_000,
  addons: [],
  status: 'active',
  attended: null,
  reminder: null,
  reminderAt: null,
});

describe('sayOnPhone', () => {
  it('names the day once for visits of one day, in their order (2.6)', () => {
    expect(sayOnPhone([visit('2026-12-15T11:45:00+02:00'), visit('2026-12-15T11:00:00+02:00')])).toBe(
      'Чекаємо вас у\u00A0вівторок об\u00A011:00, а\u00A0потім об\u00A011:45',
    );
  });

  it('names each new day', () => {
    expect(sayOnPhone([visit('2026-12-15T11:00:00+02:00'), visit('2026-12-17T09:00:00+02:00')])).toBe(
      'Чекаємо вас у\u00A0вівторок об\u00A011:00, а\u00A0потім у\u00A0четвер о\u00A009:00',
    );
  });
});

describe('doneView (2.6)', () => {
  it('groups the saved visits by day in time order and sums their prices', () => {
    const later = { ...visit('2026-12-16T09:00:00+02:00'), id: 'later' };
    const first = { ...visit('2026-12-15T11:00:00+02:00'), id: 'first' };
    const second = { ...visit('2026-12-15T11:45:00+02:00'), id: 'second', priceKop: 50_000 };
    const other = { ...visit('2026-12-15T12:00:00+02:00'), id: 'other' };
    const view = doneView(
      { patients, rooms, services, appointments: [later, second, other, first] },
      { patientId: demoId('pt-koval'), appointmentIds: ['first', 'second', 'later'], newPatient: false },
    );
    expect(view.patient.id).toBe(demoId('pt-koval'));
    expect(view.days.map(({ day, visits }) => [day, visits.map(({ appointment }) => appointment.id)])).toEqual([
      ['2026-12-15', ['first', 'second']],
      ['2026-12-16', ['later']],
    ]);
    expect(view.totalKop).toBe(410_000);
  });
});
