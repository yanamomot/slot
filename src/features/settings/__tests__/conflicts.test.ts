import { describe, expect, it } from '@jest/globals';

import { rooms, services, workingHours } from '@/data/demo';
import type { Appointment, ClinicState, WorkingHours } from '@/data/types';
import { nearestFree } from '@/data/slots';
import { addDaysToKey, dayKeyOf, isoAt } from '@/format/date';

import {
  cancelAllLabel,
  choicesChanged,
  conflictsOf,
  currentChoices,
  keptAction,
  outcomeOf,
  proposeResolutions,
  recheckedResolutions,
  savedChoices,
  scheduleForChoice,
  undecidedIds,
  withResolutions,
  type Resolution,
} from '../conflicts';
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

  it('takes a visit that already did not fit when new closed time covers it', () => {
    const visits = [
      visit('outside-hours', `${WEDNESDAY}T07:00:00+02:00`),
      visit('a', `${WEDNESDAY}T09:00:00+02:00`),
      visit('over-a', `${WEDNESDAY}T09:15:00+02:00`),
      visit('later', `${WEDNESDAY}T12:00:00+02:00`),
    ];
    const morning: ClinicState = {
      ...state(visits),
      closures: [{ id: 'c1', roomId: null, kind: 'time', day: WEDNESDAY, start: '07:00', end: '10:00' }],
    };
    expect(ids(conflictsOf(state(visits), morning, NOW))).toEqual(['outside-hours', 'a', 'over-a']);
    const wholeDay: ClinicState = {
      ...state(visits),
      closures: [{ id: 'c2', roomId: null, kind: 'days', from: WEDNESDAY, to: WEDNESDAY }],
    };
    expect(ids(conflictsOf(state(visits), wholeDay, NOW))).toEqual(['outside-hours', 'a', 'over-a', 'later']);
  });

  it('takes, for a part of a day in one room, only the visits of that room that overlap those hours', () => {
    const visits = [
      visit('ends-as-it-starts', `${WEDNESDAY}T10:30:00+02:00`),
      visit('runs-into-it', `${WEDNESDAY}T11:00:00+02:00`, { durationMin: 45 }),
      visit('inside', `${WEDNESDAY}T11:45:00+02:00`, { durationMin: 15 }),
      visit('runs-out-of-it', `${WEDNESDAY}T12:15:00+02:00`),
      visit('starts-as-it-ends', `${WEDNESDAY}T12:45:00+02:00`),
      visit('other-room', `${WEDNESDAY}T11:30:00+02:00`, { roomId: demoId('room-us') }),
      visit('other-day', `${THURSDAY}T11:30:00+02:00`),
    ];
    const closed: ClinicState = {
      ...state(visits),
      closures: [{ id: 'c1', roomId: demoId('room-endo'), kind: 'time', day: WEDNESDAY, start: '11:00', end: '12:45' }],
    };
    expect(ids(conflictsOf(state(visits), closed, NOW))).toEqual(['runs-into-it', 'inside', 'runs-out-of-it']);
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

  it('gives the same times over a long closure with many visits as a search through all of them', () => {
    const CLOSED_FROM = WEDNESDAY;
    const CLOSED_TO = '2026-12-23';
    // Four weeks before and after the closure, so most visits are of other days than the searched one.
    const visits = Array.from({ length: 60 }, (_, offset) => addDaysToKey('2026-11-20', offset)).flatMap((day) =>
      ['08:00', '09:00', '10:00', '11:00', '12:00'].map((time) => visit(`${day} ${time}`, isoAt(day, time))),
    );
    const closed: ClinicState = {
      ...state(visits),
      closures: [{ id: 'c1', roomId: null, kind: 'days', from: CLOSED_FROM, to: CLOSED_TO }],
    };
    const conflicts = conflictsOf(state(visits), closed, NOW);
    const moving = new Set(ids(conflicts));
    let taken = visits.filter(({ id }) => !moving.has(id));
    const expected = conflicts.map((conflict) => {
      const day = dayKeyOf(conflict.startsAt);
      const slot = nearestFree({ ...closed, appointments: taken }, conflict.roomId, conflict.durationMin, day, NOW);
      if (!slot) throw new Error('Every visit has a free time here');
      taken = [...taken, { ...conflict, startsAt: isoAt(slot.day, slot.time) }];
      return { appointmentId: conflict.id, action: { kind: 'move', slot } };
    });

    expect(conflicts.length).toBeGreaterThan(20);
    expect(proposeResolutions(closed, conflicts, NOW)).toEqual(expected);
  });

  it('leaves a visit with no free time for her to decide, not cancelled', () => {
    const a = visit('a', `${WEDNESDAY}T09:00:00+02:00`);
    const noHours = state(
      [a],
      workingHours.filter(({ roomId }) => roomId !== demoId('room-endo')),
    );
    expect(proposeResolutions(noHours, [a], NOW)).toEqual([{ appointmentId: 'a', action: { kind: 'undecided' } }]);
  });

  it('keeps an undecided visit as it is on save and out of the way of the others’ new times', () => {
    const a = visit('a', `${WEDNESDAY}T09:00:00+02:00`);
    const b = visit('b', `${WEDNESDAY}T10:00:00+02:00`);
    const resolutions: Resolution[] = [
      { appointmentId: 'a', action: { kind: 'undecided' } },
      { appointmentId: 'b', action: { kind: 'cancel' } },
    ];
    expect(undecidedIds(resolutions)).toEqual(['a']);
    expect(withResolutions(state([a, b]), resolutions).appointments[0]).toEqual(a);
    expect(ids(scheduleForChoice(state([a, b]), resolutions, 'b').appointments)).toEqual([]);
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

describe('outcomeOf', () => {
  it('reads a saved visit back as cancelled or as moved to its new time', () => {
    const a = visit('a', `${THURSDAY}T08:30:00+02:00`);
    expect(outcomeOf(a)).toEqual({ kind: 'move', slot: { day: THURSDAY, time: '08:30' } });
    expect(outcomeOf({ ...a, status: 'cancelled' })).toEqual({ kind: 'cancel' });
  });
});

describe('keptAction ("Не скасовувати")', () => {
  const a = visit('a', `${WEDNESDAY}T10:00:00+02:00`);
  const b = visit('b', `${WEDNESDAY}T12:00:00+02:00`);
  const at = (time: string) => ({ kind: 'move' as const, slot: { day: WEDNESDAY, time } });

  it('gives back the time chosen before while it is still free', () => {
    const resolutions: Resolution[] = [{ appointmentId: 'a', action: { kind: 'cancel' } }];
    expect(keptAction(state([a, b]), resolutions, a, at('11:00'), NOW)).toEqual(at('11:00'));
  });

  it('leaves the visit without a time, saying the time was taken, when another one took it meanwhile', () => {
    const resolutions: Resolution[] = [
      { appointmentId: 'a', action: { kind: 'cancel' } },
      { appointmentId: 'b', action: at('11:00') },
    ];
    expect(keptAction(state([a, b]), resolutions, a, at('11:00'), NOW)).toEqual({
      kind: 'undecided',
      stale: { reason: 'taken', time: '11:00' },
    });
  });

  it('leaves the visit without a time when it had none', () => {
    expect(keptAction(state([a]), [], a, { kind: 'undecided' }, NOW)).toEqual({ kind: 'undecided' });
    const taken = { kind: 'undecided', stale: { reason: 'taken', time: '11:00' } } as const;
    expect(keptAction(state([a]), [], a, taken, NOW)).toEqual(taken);
  });
});

describe('recheckedResolutions (a list left open)', () => {
  const a = visit('a', `${WEDNESDAY}T10:00:00+02:00`);
  const at = (time: string): Resolution => ({
    appointmentId: 'a',
    action: { kind: 'move', slot: { day: WEDNESDAY, time } },
  });
  const lost = (reason: 'taken' | 'passed', time: string): Resolution => ({
    appointmentId: 'a',
    action: { kind: 'undecided', stale: { reason, time } },
  });

  it('keeps the proposed times while they are free', () => {
    const visits = [a, visit('b', `${WEDNESDAY}T10:00:00+02:00`)];
    const proposed = proposeResolutions(state(visits), visits, NOW);
    expect(recheckedResolutions(state(visits), proposed, NOW)).toEqual(proposed);
  });

  it('drops a time that went by', () => {
    const later = `${WEDNESDAY}T11:00:00+02:00`;
    expect(recheckedResolutions(state([a]), [at('11:00')], later)).toEqual([lost('passed', '11:00')]);
  });

  it('drops a time another visit of the room took meanwhile', () => {
    const taker = visit('new', `${WEDNESDAY}T11:00:00+02:00`);
    expect(recheckedResolutions(state([a, taker]), [at('11:00')], NOW)).toEqual([lost('taken', '11:00')]);
  });

  it('drops a time the same person now has in another room', () => {
    const own = visit('own', `${WEDNESDAY}T11:00:00+02:00`, { patientId: a.patientId, roomId: demoId('room-us') });
    expect(recheckedResolutions(state([a, own]), [at('11:00')], NOW)).toEqual([lost('taken', '11:00')]);
  });

  it('drops a time outside the hours the room has now', () => {
    expect(recheckedResolutions(state([a], []), [at('11:00')], NOW)).toEqual([lost('taken', '11:00')]);
  });

  it('keeps a free time that is off the grid of free times', () => {
    expect(recheckedResolutions(state([a]), [at('11:05')], NOW)).toEqual([at('11:05')]);
  });

  it('leaves a cancel and a visit without a time as they are', () => {
    const resolutions: Resolution[] = [{ appointmentId: 'a', action: { kind: 'cancel' } }];
    expect(recheckedResolutions(state([a]), resolutions, NOW)).toEqual(resolutions);
  });
});

describe('choicesChanged', () => {
  const proposed: Resolution[] = [
    { appointmentId: 'a', action: { kind: 'move', slot: { day: WEDNESDAY, time: '11:00' } } },
  ];

  it('is false while every visit is as proposed', () => {
    expect(choicesChanged(proposed, [...proposed])).toBe(false);
  });

  it('is true after another time or a cancel', () => {
    const other: Resolution = { appointmentId: 'a', action: { kind: 'move', slot: { day: WEDNESDAY, time: '12:00' } } };
    expect(choicesChanged(proposed, [other])).toBe(true);
    expect(choicesChanged(proposed, [{ appointmentId: 'a', action: { kind: 'cancel' } }])).toBe(true);
  });
});

describe('cancelAllLabel', () => {
  const cancel = (id: string): Resolution => ({ appointmentId: id, action: { kind: 'cancel' } });

  it('names the save by the cancels when nothing is moved', () => {
    expect(cancelAllLabel([cancel('a')], 'закрити')).toBe('Скасувати запис і закрити');
    expect(cancelAllLabel([cancel('a'), cancel('b')], 'змінити години')).toBe('Скасувати записи й змінити години');
  });

  it('is null while some visit is not cancelled', () => {
    expect(cancelAllLabel([cancel('a'), { appointmentId: 'b', action: { kind: 'undecided' } }], 'зберегти')).toBeNull();
  });
});

describe('currentChoices (the list left open while sync brings changes)', () => {
  const closeWednesday = (clinic: ClinicState): ClinicState => ({
    ...clinic,
    closures: [...clinic.closures, { id: 'c1', roomId: null, kind: 'days', from: WEDNESDAY, to: WEDNESDAY }],
  });
  const a = visit('a', `${WEDNESDAY}T09:00:00+02:00`);
  const b = visit('b', `${WEDNESDAY}T10:00:00+02:00`);
  const chosen: Resolution[] = [
    { appointmentId: 'a', action: { kind: 'move', slot: { day: THURSDAY, time: '08:00' } } },
    { appointmentId: 'b', action: { kind: 'cancel' } },
  ];
  const listOf = (visits: Appointment[], now = NOW) => currentChoices(state(visits), closeWednesday, chosen, NOW, now);

  it('adds a visit that arrives in the closed time, for her to decide, and keeps the other choices', () => {
    const late = visit('late', `${WEDNESDAY}T11:00:00+02:00`);
    const list = listOf([a, b, late]);
    expect(ids(list.conflicts)).toEqual(['a', 'b', 'late']);
    expect(list.resolutions).toEqual([
      ...chosen,
      { appointmentId: 'late', action: { kind: 'undecided', added: true } },
    ]);
  });

  it('drops a visit that was removed, cancelled or moved out of the closed time', () => {
    expect(ids(listOf([a]).conflicts)).toEqual(['a']);
    expect(listOf([a, { ...b, status: 'cancelled' }]).resolutions).toEqual(chosen.slice(0, 1));
    expect(listOf([{ ...a, startsAt: `${THURSDAY}T12:00:00+02:00` }, b]).resolutions).toEqual(chosen.slice(1));
  });

  it('keeps her choice for a visit that comes back', () => {
    expect(listOf([b]).resolutions).toEqual(chosen.slice(1));
    expect(listOf([a, b]).resolutions).toEqual(chosen);
  });

  it('keeps a visit that started while the list was open', () => {
    expect(ids(listOf([a, b], `${WEDNESDAY}T09:30:00+02:00`).conflicts)).toEqual(['a', 'b']);
  });

  it('asks again for a chosen time that another visit took meanwhile', () => {
    const taker = visit('taker', `${THURSDAY}T08:00:00+02:00`);
    expect(listOf([a, b, taker]).resolutions[0]).toEqual({
      appointmentId: 'a',
      action: { kind: 'undecided', stale: { reason: 'taken', time: '08:00' } },
    });
  });
});

describe('savedChoices (the save of the list, tried again after «Не вдалося зберегти на телефоні»)', () => {
  const closeWednesday = (clinic: ClinicState): ClinicState => ({
    ...clinic,
    closures: [...clinic.closures, { id: 'c1', roomId: null, kind: 'days', from: WEDNESDAY, to: WEDNESDAY }],
  });
  const a = visit('a', `${WEDNESDAY}T09:00:00+02:00`);
  const b = visit('b', `${WEDNESDAY}T10:00:00+02:00`);
  const chosen: Resolution[] = [
    { appointmentId: 'a', action: { kind: 'move', slot: { day: THURSDAY, time: '08:00' } } },
    { appointmentId: 'b', action: { kind: 'cancel' } },
  ];
  const save = (visits: Appointment[]) => savedChoices(state(visits), closeWednesday, chosen, NOW, NOW);

  it('saves the change with her choices when the records are as she saw them', () => {
    expect(save([a, b])).toEqual(withResolutions(closeWednesday(state([a, b])), chosen));
  });

  it('saves nothing when sync changed the list since she chose', () => {
    // A visit came into the closed time, a chosen time was taken, a visit left the list.
    expect(save([a, b, visit('late', `${WEDNESDAY}T11:00:00+02:00`)])).toBeNull();
    expect(save([a, b, visit('other', `${THURSDAY}T08:00:00+02:00`, { roomId: a.roomId })])).toBeNull();
    expect(save([a])).toBeNull();
  });
});
