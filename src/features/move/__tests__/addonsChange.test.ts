import { describe, expect, it } from '@jest/globals';

import { DEMO_NOW, appointments, closures, dailyBreaks, rooms, services, workingHours } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import type { Appointment, ClinicState, Closure, DailyBreak } from '@/data/types';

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

describe('a longer visit and the time the room does not work', () => {
  // Gastroscopy tomorrow, Wednesday, 11:00–11:30, the room free until 12:00; the biopsy makes it end at 11:45.
  const wednesday = visit('apt-wed-4');
  const endo = demoId('room-endo');
  const pause = (start: string, end: string, changes: Partial<DailyBreak> = {}): DailyBreak => ({
    id: 'pause',
    roomId: endo,
    weekday: 3,
    start,
    end,
    ...changes,
  });
  const closed = (start: string, end: string, roomId: string | null = endo, day = '2026-12-16'): Closure => ({
    id: 'closed',
    roomId,
    kind: 'time',
    day,
    start,
    end,
  });
  const outcomeWith = (changes: Partial<ClinicState>) =>
    addonsChangeOutcome({ ...clinic, ...changes }, wednesday, [biopsy], DEMO_NOW);
  const clashWith = (kind: 'break' | 'closed') => ({
    kind: 'doesNotFit',
    clash: { kind, span: { start: '11:40', end: '12:00' } },
  });

  it("says it does not fit when the visit grows into its room's break, naming the break", () => {
    expect(outcomeWith({ dailyBreaks: [pause('11:40', '12:00')] })).toMatchObject(clashWith('break'));
  });

  it('names the one the visit runs into first when it grows into both a break and closed time', () => {
    const both = { dailyBreaks: [pause('11:40', '12:00')], closures: [closed('11:35', '12:00')] };
    expect(outcomeWith(both)).toMatchObject({ clash: { kind: 'closed', span: { start: '11:35' } } });
  });

  it('saves at once when the longer visit ends exactly as the break starts', () => {
    expect(outcomeWith({ dailyBreaks: [pause('11:45', '12:00')] }).kind).toBe('save');
  });

  it('saves at once past a break of another room or of another weekday', () => {
    const elsewhere = [pause('11:40', '12:00', { roomId: demoId('room-us') }), pause('11:40', '12:00', { weekday: 4 })];
    expect(outcomeWith({ dailyBreaks: elsewhere }).kind).toBe('save');
  });

  it('says it does not fit when the visit grows into time closed by hand, for its room or for all', () => {
    expect(outcomeWith({ closures: [closed('11:40', '12:00')] })).toMatchObject(clashWith('closed'));
    expect(outcomeWith({ closures: [closed('11:40', '12:00', null)] })).toMatchObject(clashWith('closed'));
  });

  it('saves at once when the longer visit ends exactly as the closed time starts', () => {
    expect(outcomeWith({ closures: [closed('11:45', '12:00')] }).kind).toBe('save');
  });

  it('saves at once past time closed for another room or on another day', () => {
    const elsewhere = [closed('11:40', '12:00', demoId('room-us')), closed('11:40', '12:00', endo, '2026-12-17')];
    expect(outcomeWith({ closures: elsewhere }).kind).toBe('save');
  });

  it('does not ask about a break the visit already ran into, only about the time added', () => {
    expect(outcomeWith({ dailyBreaks: [pause('11:15', '11:30')] }).kind).toBe('save');
  });
});
