import { describe, expect, it } from '@jest/globals';

import { appointments, DEMO_NOW, services } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import type { Appointment } from '@/data/types';

import { acceptedOver, firstStalePick, pickStateOf, timeStepId } from '../pick';

const TODAY = '2026-12-15';
const gastro = services.find(({ id }) => id === demoId('svc-gastro'));
if (!gastro) throw new Error('The demo has a gastroscopy');
const wanted = { roomId: gastro.roomId, durationMin: gastro.durationMin, patientId: null };
const pick = { day: TODAY, time: '13:00' };
const [sample] = appointments;
if (!sample) throw new Error('The demo day has visits');
/** A visit that took the time after it was picked: moved there or synced in. */
const taker: Appointment = { ...sample, id: 'taker', roomId: gastro.roomId, startsAt: `${TODAY}T13:15:00+02:00` };

describe('a time picked a while ago', () => {
  it('stays while nothing takes it', () => {
    expect(pickStateOf(appointments, pick, wanted, DEMO_NOW)).toBe('free');
  });

  it('is taken by a visit of the room that arrived on it', () => {
    expect(pickStateOf([...appointments, taker], pick, wanted, DEMO_NOW)).toBe('taken');
  });

  it("is taken by the patient's own visit in another room, not by a stranger's there", () => {
    const elsewhere = [...appointments, { ...taker, roomId: demoId('room-us') }];
    expect(pickStateOf(elsewhere, pick, wanted, DEMO_NOW)).toBe('free');
    expect(pickStateOf(elsewhere, pick, { ...wanted, patientId: taker.patientId }, DEMO_NOW)).toBe('taken');
  });

  it('is passed once its minute comes', () => {
    expect(pickStateOf(appointments, pick, wanted, `${TODAY}T13:00:00+02:00`)).toBe('passed');
  });

  it('set by hand over a visit stays over that one, until it moves or another arrives', () => {
    const withTaker = [...appointments, taker];
    const byHand = { ...pick, over: acceptedOver(withTaker, pick, wanted) };
    expect(pickStateOf(withTaker, byHand, wanted, DEMO_NOW)).toBe('free');
    const moved = [...appointments, { ...taker, startsAt: `${TODAY}T13:05:00+02:00` }];
    expect(pickStateOf(moved, byHand, wanted, DEMO_NOW)).toBe('taken');
    expect(pickStateOf([...withTaker, { ...taker, id: 'second' }], byHand, wanted, DEMO_NOW)).toBe('taken');
  });
});

describe('a booking before it is saved', () => {
  it('names the procedure whose time is gone', () => {
    const picks = { [gastro.id]: pick };
    expect(firstStalePick(appointments, [gastro], picks, null, DEMO_NOW)).toBe(-1);
    expect(firstStalePick([...appointments, taker], [gastro], picks, null, DEMO_NOW)).toBe(0);
  });
});

describe('timeStepId', () => {
  it('names each time step by its service index, the first one opened without an index too', () => {
    expect(timeStepId('2')).toBe('2');
    expect(timeStepId(undefined)).toBe('0');
  });
});
