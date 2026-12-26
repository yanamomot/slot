import { describe, expect, it } from '@jest/globals';

import { appointments, closures, dailyBreaks, rooms, services, workingHours } from '@/data/demo';
import type { ClinicState } from '@/data/types';

import { withLengthForBooked, withService } from '../service';
import { demoId } from '@/data/demoIds';

const clinic: ClinicState = { rooms, services, serviceAddons: [], workingHours, dailyBreaks, closures, appointments };
const gastro = services.find(({ id }) => id === demoId('svc-gastro'));
if (!gastro) throw new Error('No demo gastroscopy');
const booked = appointments.filter(({ serviceId }) => serviceId === gastro.id);

describe('saving a procedure (9.2–9.4)', () => {
  it('keeps the price and the room of booked visits when the procedure changes them', () => {
    const saved = withService(clinic, { ...gastro, priceKop: gastro.priceKop * 2, roomId: demoId('room-us') });
    expect(saved.services.find(({ id }) => id === gastro.id)).toMatchObject({ roomId: demoId('room-us') });
    expect(saved.appointments).toBe(clinic.appointments);
  });

  it('adds a new procedure at the end', () => {
    const added = { ...gastro, id: 'svc-new', name: 'Нова' };
    expect(withService(clinic, added).services.at(-1)).toBe(added);
  });

  it('gives the new length to the chosen booked visits only, with their price kept', () => {
    const [first, second] = booked;
    if (!first || !second) throw new Error('Need two booked gastroscopies');
    const saved = withLengthForBooked(clinic, { ...gastro, durationMin: 45, priceKop: 1 }, new Set([first.id]));
    const byId = (id: string) => saved.appointments.find((item) => item.id === id);
    expect(byId(first.id)).toEqual({ ...first, durationMin: 45 });
    expect(byId(second.id)).toBe(second);
  });
});
