import { describe, expect, it, jest } from '@jest/globals';

import { appointments, closures, dailyBreaks, rooms, serviceAddons, services, workingHours } from '@/data/demo';
import type { ClinicChange } from '@/data/clinicChange';
import type { Booking } from '@/data/store';
import type { ClinicState } from '@/data/types';

import { replaceBooking, withoutBooking } from '../correction';

const clinic: ClinicState = { rooms, services, serviceAddons, workingHours, dailyBreaks, closures, appointments };
const [first, second] = appointments;
if (!first || !second) throw new Error('No demo visits');

const old: Booking = { patientId: first.patientId, appointmentIds: [first.id], newPatient: false };
const next: Booking = { patientId: first.patientId, appointmentIds: [second.id], newPatient: false };

const writes = () => {
  const changes: ClinicChange[] = [];
  return {
    changes,
    unbook: jest.fn(async (_booking: Booking) => true),
    changeClinic: jest.fn(async (change: ClinicChange) => {
      changes.push(change);
      return null;
    }),
  };
};

describe('correcting a saved booking', () => {
  it('frees the time of the booking being corrected, and of nothing else', () => {
    expect(withoutBooking(appointments, old)).toEqual(appointments.filter(({ id }) => id !== first.id));
    expect(withoutBooking(appointments, null)).toEqual(appointments);
  });

  it('takes off only the old visits, keeping the new ones', async () => {
    const store = writes();
    await expect(replaceBooking(store, old, next)).resolves.toEqual(next);
    expect(store.unbook).not.toHaveBeenCalled();
    const [change] = store.changes;
    expect(change?.(clinic).appointments).toEqual(withoutBooking(appointments, old));
  });

  it('keeps a new person as new while the correction is for them', async () => {
    const store = writes();
    await expect(replaceBooking(store, { ...old, newPatient: true }, next)).resolves.toEqual({
      ...next,
      newPatient: true,
    });
    expect(store.unbook).not.toHaveBeenCalled();
  });

  it('removes the person the wrong booking added when the correction is for another', async () => {
    const store = writes();
    const wrong = { ...old, newPatient: true };
    const other = { ...next, patientId: 'someone-else' };
    await expect(replaceBooking(store, wrong, other)).resolves.toEqual(other);
    expect(store.unbook).toHaveBeenCalledWith(wrong);
    expect(store.changeClinic).not.toHaveBeenCalled();
  });
});
