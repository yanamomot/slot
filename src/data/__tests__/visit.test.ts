import { describe, expect, it } from '@jest/globals';

import { DEMO_NOW, appointments, services } from '../demo';
import type { Appointment } from '../types';
import { appointmentsOfDay, canChange, movedVisit, withAddonPicks, withReplaced } from '../visit';
import { demoId } from '@/data/demoIds';

const visit = (id: string): Appointment => {
  const found = appointments.find((item) => item.id === id);
  if (!found) throw new Error(`No demo appointment ${id}`);
  return found;
};

describe('canChange (5.1)', () => {
  it('allows an active visit of today or later', () => {
    expect(canChange(visit(demoId('apt-4')), DEMO_NOW)).toBe(true);
    expect(canChange(visit(demoId('apt-wed-1')), DEMO_NOW)).toBe(true);
  });

  it('allows a visit of today that has already started but is not marked', () => {
    expect(canChange(visit(demoId('apt-6')), DEMO_NOW)).toBe(true);
  });

  it('refuses a visit the patient came to, one of a day gone by and a cancelled one', () => {
    expect(canChange(visit(demoId('apt-1')), DEMO_NOW)).toBe(false);
    expect(canChange(visit(demoId('apt-mon-3')), DEMO_NOW)).toBe(false);
    expect(canChange({ ...visit(demoId('apt-4')), status: 'cancelled' }, DEMO_NOW)).toBe(false);
  });

  it('allows moving a no-show of today', () => {
    expect(canChange(visit(demoId('apt-2')), DEMO_NOW)).toBe(true);
  });
});

describe('appointmentsOfDay', () => {
  const at = (id: string, startsAt: string): Appointment => ({ ...visit(demoId('apt-4')), id, startsAt });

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

describe('move and "Відмінити" (5.5, 6.2)', () => {
  const colono = services.find(({ id }) => id === demoId('svc-colono'));
  if (!colono) throw new Error('No demo service svc-colono');

  it('takes room, length and price from the new procedure and drops the old marks', () => {
    const before = { ...visit(demoId('apt-4')), reminder: 'confirmed' as const, reminderAt: DEMO_NOW };
    const moved = movedVisit(before, colono, '2026-12-16T09:00:00+02:00', []);
    expect(moved).toEqual({
      ...before,
      serviceId: colono.id,
      roomId: colono.roomId,
      startsAt: '2026-12-16T09:00:00+02:00',
      durationMin: colono.durationMin,
      priceKop: colono.priceKop,
      attended: null,
      reminder: null,
      reminderAt: null,
    });
  });

  it('puts a moved or cancelled visit back exactly as it was', () => {
    const before = visit(demoId('apt-4'));
    const moved = withReplaced(appointments, movedVisit(before, colono, '2026-12-16T09:00:00+02:00', []));
    expect(withReplaced(moved, before)).toEqual(appointments);
    const cancelled = withReplaced(appointments, { ...before, status: 'cancelled' });
    expect(withReplaced(cancelled, before)).toEqual(appointments);
  });

  it('refuses a visit that is not there', () => {
    expect(() => withReplaced([], visit(demoId('apt-4')))).toThrow(`No appointment ${demoId('apt-4')}`);
  });
});

describe('add-ons of a visit (row 5, add-ons)', () => {
  const biopsy = { id: 'biopsy', name: 'Біопсія', minutes: 15, priceKop: 40_000 };
  const sedation = { id: 'sedation', name: 'Наркоз', minutes: null, priceKop: 90_000 };
  const base = visit(demoId('apt-4'));
  const booked = { ...base, durationMin: base.durationMin + 15, priceKop: base.priceKop + 40_000, addons: [biopsy] };

  it('takes other ticks on top of the length and price it was booked with', () => {
    expect(withAddonPicks(booked, [sedation])).toEqual({
      ...booked,
      addons: [sedation],
      durationMin: base.durationMin,
      priceKop: base.priceKop + 90_000,
    });
    expect(withAddonPicks(booked, [])).toEqual({ ...base, addons: [] });
  });

  it('a move keeps the add-ons it is given, with their minutes and prices', () => {
    const colono = services.find(({ id }) => id === demoId('svc-colono'));
    if (!colono) throw new Error('No demo service svc-colono');
    const moved = movedVisit(booked, colono, '2026-12-16T09:00:00+02:00', [biopsy]);
    expect(moved).toMatchObject({
      addons: [biopsy],
      durationMin: colono.durationMin + 15,
      priceKop: colono.priceKop + 40_000,
    });
  });
});
