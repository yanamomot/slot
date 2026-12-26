import { describe, expect, it } from '@jest/globals';

import { rooms, services, workingHours } from '@/data/demo';
import type { Appointment, ClinicState, WorkingHours } from '@/data/types';

import { conflictsOf, proposeResolutions, withResolutions } from '../conflicts';
import { demoId } from '@/data/demoIds';

const NOW = '2026-12-15T10:00:00+02:00';
const WEDNESDAY = '2026-12-16';
const THURSDAY = '2026-12-17';

const visit = (id: string, startsAt: string, extra: Partial<Appointment> = {}): Appointment => ({
  id,
  patientId: `pt-${id}`,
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
  ...extra,
});

const state = (appointments: Appointment[], hours: readonly WorkingHours[] = workingHours): ClinicState => ({
  rooms,
  services,
  serviceAddons: [],
  workingHours: hours,
  dailyBreaks: [],
  closures: [],
  appointments,
});

const ids = (list: readonly Appointment[]) => list.map(({ id }) => id);

describe('conflictsOf (rows 9–11)', () => {
  it('finds a visit a new break covers on its weekday only', () => {
    const visits = [visit('tue', '2026-12-22T10:00:00+02:00'), visit('wed', `${WEDNESDAY}T10:00:00+02:00`)];
    const lunch = { id: 'b', roomId: demoId('room-endo'), weekday: 2, start: '10:00', end: '10:30' } as const;
    expect(ids(conflictsOf(state(visits), { ...state(visits), dailyBreaks: [lunch] }, NOW))).toEqual(['tue']);
  });

  it('finds the visits that shorter hours leave outside, and only those', () => {
    const visits = [visit('early', `${WEDNESDAY}T09:00:00+02:00`), visit('late', `${WEDNESDAY}T12:30:00+02:00`)];
    const shorter = workingHours.map((item) => (item.id === demoId('wh-endo-3') ? { ...item, end: '12:00' } : item));
    expect(ids(conflictsOf(state(visits), state(visits, shorter), NOW))).toEqual(['late']);
  });

  it('takes every visit of a day closed whole, but not a visit already over or one cancelled', () => {
    const visits = [
      visit('past', '2026-12-15T08:00:00+02:00'),
      visit('a', `${WEDNESDAY}T09:00:00+02:00`),
      visit('b', `${WEDNESDAY}T10:00:00+02:00`),
      visit('gone', `${WEDNESDAY}T11:00:00+02:00`, { status: 'cancelled' }),
    ];
    const closed: ClinicState = {
      ...state(visits),
      closures: [{ id: 'c1', roomId: null, kind: 'days', from: '2026-12-15', to: WEDNESDAY }],
    };
    expect(ids(conflictsOf(state(visits), closed, NOW))).toEqual(['a', 'b']);
  });

  it('moves the later of two visits a longer procedure makes overlap', () => {
    const before = [visit('first', `${WEDNESDAY}T09:00:00+02:00`), visit('second', `${WEDNESDAY}T09:30:00+02:00`)];
    const after = before.map((item) => (item.id === 'first' ? { ...item, durationMin: 45 } : item));
    expect(ids(conflictsOf(state(before), state(after), NOW))).toEqual(['second']);
  });

  it('leaves out a clash that was there before the change', () => {
    const visits = [visit('a', `${WEDNESDAY}T09:00:00+02:00`), visit('b', `${WEDNESDAY}T09:15:00+02:00`)];
    expect(conflictsOf(state(visits), state(visits), NOW)).toEqual([]);
  });
});

describe('proposeResolutions and withResolutions', () => {
  it('gives each conflict the nearest free time in turn, clear of the person’s other visits', () => {
    const own = visit('own', `${THURSDAY}T08:00:00+02:00`, { patientId: 'pt-a', roomId: demoId('room-us') });
    const a = visit('a', `${WEDNESDAY}T09:00:00+02:00`, { patientId: 'pt-a' });
    const b = visit('b', `${WEDNESDAY}T10:00:00+02:00`);
    const closed: ClinicState = {
      ...state([own, a, b]),
      closures: [{ id: 'c1', roomId: demoId('room-endo'), kind: 'days', from: WEDNESDAY, to: WEDNESDAY }],
    };
    expect(proposeResolutions(closed, [a, b], NOW)).toEqual([
      { appointmentId: 'a', action: { kind: 'move', slot: { day: THURSDAY, time: '08:30' } } },
      { appointmentId: 'b', action: { kind: 'move', slot: { day: THURSDAY, time: '08:00' } } },
    ]);
  });

  it('cancels a visit whose room no longer works on any day', () => {
    const a = visit('a', `${WEDNESDAY}T09:00:00+02:00`);
    const noHours = state(
      [a],
      workingHours.filter(({ roomId }) => roomId !== demoId('room-endo')),
    );
    expect(proposeResolutions(noHours, [a], NOW)).toEqual([{ appointmentId: 'a', action: { kind: 'cancel' } }]);
  });

  it('saves a move with the old call, its time and the mark cleared, and a cancel as cancelled', () => {
    const a = visit('a', `${WEDNESDAY}T09:00:00+02:00`, {
      reminder: 'confirmed',
      reminderAt: `${WEDNESDAY}T08:00:00+02:00`,
    });
    const b = visit('b', `${WEDNESDAY}T10:00:00+02:00`);
    const saved = withResolutions(state([a, b]), [
      { appointmentId: 'a', action: { kind: 'move', slot: { day: THURSDAY, time: '08:00' } } },
      { appointmentId: 'b', action: { kind: 'cancel' } },
    ]);
    expect(saved.appointments).toEqual([
      { ...a, startsAt: `${THURSDAY}T08:00:00+02:00`, reminder: null, reminderAt: null, attended: null },
      { ...b, status: 'cancelled' },
    ]);
  });
});
