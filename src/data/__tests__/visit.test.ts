import { describe, expect, it } from '@jest/globals';

import { DEMO_NOW, appointments } from '../demo';
import type { Appointment } from '../types';
import { canChange } from '../visit';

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
