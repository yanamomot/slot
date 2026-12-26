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
    expect(outcome).toMatchObject({ kind: 'doesNotFit', overlapping: [visit('apt-5')] });
  });

  it('saves a visit already done without a check: it records what was done', () => {
    const outcome = addonsChangeOutcome(clinic, visit('apt-1'), [biopsy], DEMO_NOW);
    expect(outcome.kind).toBe('save');
    expect(outcome.next.durationMin).toBe(visit('apt-1').durationMin + 15);
  });
});
