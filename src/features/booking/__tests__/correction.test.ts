import { describe, expect, it } from '@jest/globals';

import { appointments } from '@/data/demo';
import type { Booking } from '@/data/store';

import { withoutBooking } from '../correction';

const [first] = appointments;
if (!first) throw new Error('No demo visits');

const old: Booking = { patientId: first.patientId, appointmentIds: [first.id], newPatient: false };

describe('correcting a saved booking', () => {
  it('frees the time of the booking being corrected, and of nothing else', () => {
    expect(withoutBooking(appointments, old)).toEqual(appointments.filter(({ id }) => id !== first.id));
    expect(withoutBooking(appointments, null)).toEqual(appointments);
  });
});
