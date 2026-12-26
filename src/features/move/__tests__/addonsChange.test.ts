import { describe, expect, it } from '@jest/globals';

import { DEMO_NOW, appointments, closures, dailyBreaks, rooms, services, workingHours } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import type { Appointment, ClinicState } from '@/data/types';

import { addonsChangeOutcome } from '../addonsChange';

const clinic: ClinicState = { rooms, services, serviceAddons: [], workingHours, dailyBreaks, closures, appointments };
const visit = (id: Parameters<typeof demoId>[0]): Appointment => {
  const found = appointments.find((item) => item.id === demoId(id));
  if (!found) throw new Error(`No demo appointment ${id}`);
  return found;
};
const biopsy = { id: 'biopsy', name: 'Біопсія', minutes: 15, priceKop: 40_000 };
const sedation = { id: 'sedation', name: 'Наркоз', minutes: null, priceKop: 90_000 };

describe('changing the add-ons of a visit', () => {
  it('saves at once when the longer visit still fits before the next one', () => {
    const outcome = addonsChangeOutcome(clinic, visit('apt-4'), [sedation], DEMO_NOW);
    expect(outcome.kind).toBe('save');
    expect(outcome.next).toMatchObject({ addons: [sedation], priceKop: visit('apt-4').priceKop + 90_000 });
  });

  it('says it does not fit when the visit grows into the next one of its room', () => {
    // Gastroscopy at 11:30 for 30 minutes, a colonoscopy in the same room at 12:00.
    const outcome = addonsChangeOutcome(clinic, visit('apt-4'), [biopsy], DEMO_NOW);
    expect(outcome).toMatchObject({ kind: 'doesNotFit', clash: { kind: 'visit', visit: visit('apt-5') } });
  });

  it("says it does not fit when the visit grows into the same person's procedure in another room", () => {
    const ultrasound: Appointment = {
      ...visit('apt-4'),
      id: 'us-after',
      roomId: demoId('room-us'),
      serviceId: demoId('svc-us-kidneys'),
      startsAt: '2026-12-15T12:00:00+02:00',
    };
    const appointmentsOfPerson = [...appointments.filter(({ id }) => id !== demoId('apt-5')), ultrasound];
    const outcome = addonsChangeOutcome(
      { ...clinic, appointments: appointmentsOfPerson },
      visit('apt-4'),
      [biopsy],
      DEMO_NOW,
    );
    expect(outcome).toMatchObject({ kind: 'doesNotFit', clash: { kind: 'patient', visit: ultrasound } });
  });

  it('says it does not fit when the visit runs past the end of the working day', () => {
    // The endoscopy room works until 14:00 on Tuesday.
    const last: Appointment = { ...visit('apt-4'), id: 'last', startsAt: '2026-12-15T13:30:00+02:00' };
    const outcome = addonsChangeOutcome({ ...clinic, appointments: [last] }, last, [biopsy], DEMO_NOW);
    expect(outcome).toMatchObject({ kind: 'doesNotFit', clash: { kind: 'hours' } });
  });

  it('asks again about a visit that was already past closing and grows further', () => {
    const late: Appointment = { ...visit('apt-4'), id: 'late', startsAt: '2026-12-15T13:45:00+02:00' };
    const outcome = addonsChangeOutcome({ ...clinic, appointments: [late] }, late, [biopsy], DEMO_NOW);
    expect(outcome).toMatchObject({ kind: 'doesNotFit', clash: { kind: 'hours' } });
  });

  it('saves at once when an add-on is taken off: a shorter visit runs into nothing new', () => {
    const late: Appointment = { ...visit('apt-4'), id: 'late', startsAt: '2026-12-15T13:45:00+02:00' };
    const longer = addonsChangeOutcome({ ...clinic, appointments: [late] }, late, [biopsy], DEMO_NOW).next;
    expect(addonsChangeOutcome({ ...clinic, appointments: [longer] }, longer, [], DEMO_NOW).kind).toBe('save');
  });

  it('saves a visit already done without a check: it records what was done', () => {
    const outcome = addonsChangeOutcome(clinic, visit('apt-1'), [biopsy], DEMO_NOW);
    expect(outcome.kind).toBe('save');
    expect(outcome.next.durationMin).toBe(visit('apt-1').durationMin + 15);
  });
});
