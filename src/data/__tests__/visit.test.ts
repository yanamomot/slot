import { describe, expect, it } from '@jest/globals';

import { DEMO_NOW, appointments } from '../demo';
import type { Appointment } from '../types';
import { appointmentsOfDay, canChange } from '../visit';

const visit = (id: string): Appointment => {
  const found = appointments.find((item) => item.id === id);
  if (!found) throw new Error(`No demo appointment ${id}`);
  return found;
};

describe('canChange (5.1)', () => {
  it('allows an active visit of today or later', () => {
    expect(canChange(visit('apt-4'), DEMO_NOW)).toBe(true);
    expect(canChange(visit('apt-wed-1'), DEMO_NOW)).toBe(true);
  });

  it('allows a visit of today that has already started but is not marked', () => {
    expect(canChange(visit('apt-6'), DEMO_NOW)).toBe(true);
  });

  it('refuses a visit the patient came to, one of a day gone by and a cancelled one', () => {
    expect(canChange(visit('apt-1'), DEMO_NOW)).toBe(false);
    expect(canChange(visit('apt-mon-3'), DEMO_NOW)).toBe(false);
    expect(canChange({ ...visit('apt-4'), status: 'cancelled' }, DEMO_NOW)).toBe(false);
  });

  it('allows moving a no-show of today', () => {
    expect(canChange(visit('apt-2'), DEMO_NOW)).toBe(true);
  });
});

describe('appointmentsOfDay', () => {
  const at = (id: string, startsAt: string): Appointment => ({ ...visit('apt-4'), id, startsAt });

  it('keeps the visits that start on the day in the clinic time zone, midnight included', () => {
    const list = [
      at('before', '2026-12-14T23:59:00+02:00'),
      at('midnight', '2026-12-15T00:00:00+02:00'),
      at('utc-evening', '2026-12-15T22:30:00Z'),
      at('next', '2026-12-16T00:00:00+02:00'),
    ];
    expect(appointmentsOfDay(list, '2026-12-15').map(({ id }) => id)).toEqual(['midnight']);
    expect(appointmentsOfDay(list, '2026-12-16').map(({ id }) => id)).toEqual(['utc-evening', 'next']);
  });

  it('counts a day with a clock change by its real length', () => {
    const list = [at('late', '2027-03-28T23:30:00+03:00'), at('after', '2027-03-29T00:00:00+03:00')];
    expect(appointmentsOfDay(list, '2027-03-28').map(({ id }) => id)).toEqual(['late']);
  });
});
