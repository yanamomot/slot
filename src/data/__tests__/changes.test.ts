import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import {
  addonsChanged,
  booked,
  cancelled,
  clinicChanged,
  moved,
  newBooking,
  patientUpdated,
  reminderSet,
  unbooked,
  visitIn,
  visitRestored,
  type Booking,
  type BookingItem,
  type BookingPatient,
} from '../changes';
import { changesFrom, revertOf, type ClinicChange } from '../clinicChange';
import { migrate } from '../db/migrate';
import { nodeDb } from '../db/nodeDb.testing';
import { EMPTY_DATA, loadAll, saveChanges, type StoredData } from '../db/repository';
import { DEMO_NOW, demoData } from '../demo';
import { canChange } from '../visit';

const [service, otherService] = demoData.services;
const [known] = demoData.patients;
const coming = demoData.appointments.find((item) => canChange(item, DEMO_NOW));
const past = demoData.appointments.find((item) => item.status === 'active' && !canChange(item, DEMO_NOW));
if (!service || !otherService || !known || !coming || !past) throw new Error('The demo day lacks what the tests need');

/** New ids as `randomUUID` gives them on the phone, one sequence per booking. */
const counter = (prefix = 'a') => {
  let count = 0;
  return () => `00000000-0000-4000-8000-${prefix}${String((count += 1)).padStart(11, '0')}`;
};
const firstIds = counter();
const [patientId, visitId] = [firstIds(), firstIds()];

const items: readonly BookingItem[] = [{ serviceId: service.id, startsAt: '2026-12-18T09:00:00+02:00', addons: [] }];
const stranger: BookingPatient = { name: 'Тест Тестовий', phoneE164: '+380500000001' };

/** A booking saved on the demo day, as `book` does it. */
const bookOn = (state: StoredData, patient: BookingPatient, replacing: Booking | null, newId = counter()) => {
  const booking = newBooking(patient, items.length, newId, replacing);
  return { booking, after: booked(patient, items, booking, replacing)(state) };
};

describe('booking', () => {
  it('saves the visits with the room, length and price of the procedure, for a new person too', () => {
    const { booking, after } = bookOn(demoData, stranger, null);
    expect(booking).toEqual({ patientId, appointmentIds: [visitId], newPatient: true });
    expect(after.patients).toContainEqual({ id: patientId, ...stranger });
    expect(visitIn(after, visitId)).toMatchObject({
      patientId,
      roomId: service.roomId,
      durationMin: service.durationMin,
      status: 'active',
    });
  });

  it('takes a booking back with the person it added', () => {
    const { booking, after } = bookOn(demoData, stranger, null);
    expect(unbooked(booking)(after)).toEqual(demoData);
  });
});

describe('correcting a booking: one write', () => {
  it('replaces the visits of the same person and keeps a new person new', () => {
    const first = bookOn(demoData, stranger, null);
    const { booking, after } = bookOn(first.after, { id: first.booking.patientId }, first.booking, counter('b'));
    expect(booking.newPatient).toBe(true);
    expect(after.appointments.some(({ id }) => first.booking.appointmentIds.includes(id))).toBe(false);
    expect(after.appointments.filter(({ patientId }) => patientId === first.booking.patientId)).toHaveLength(1);
    expect(after.patients).toHaveLength(demoData.patients.length + 1);
  });

  it('keeps a known person as known', () => {
    const first = bookOn(demoData, { id: known.id }, null);
    const { booking } = bookOn(first.after, { id: known.id }, first.booking);
    expect(booking.newPatient).toBe(false);
  });

  it('takes off the person the wrong booking added when the correction is for someone else', () => {
    const first = bookOn(demoData, stranger, null);
    const { booking, after } = bookOn(first.after, { id: known.id }, first.booking, counter('b'));
    expect(booking.newPatient).toBe(false);
    expect(after.patients).toEqual(demoData.patients);
    expect(after.appointments.some(({ id }) => first.booking.appointmentIds.includes(id))).toBe(false);
    expect(visitIn(after, booking.appointmentIds[0] ?? '')).toMatchObject({ patientId: known.id });
  });

  it('a new person in the correction replaces the new person of the wrong booking', () => {
    const first = bookOn(demoData, stranger, null);
    const other: BookingPatient = { name: 'Інша Тестова', phoneE164: '+380500000002' };
    const { booking, after } = bookOn(first.after, other, first.booking, counter('b'));
    expect(booking.newPatient).toBe(true);
    expect(after.patients.some(({ id }) => id === first.booking.patientId)).toBe(false);
    expect(after.patients).toContainEqual({ id: booking.patientId, ...other });
  });
});

describe('changes of a visit', () => {
  it('moves a visit to another procedure and time, its marks starting over', () => {
    const marked = reminderSet(coming.id, 'confirmed', DEMO_NOW)(demoData);
    const after = moved(
      coming.id,
      { serviceId: otherService.id, startsAt: '2026-12-19T11:00:00+02:00', addons: [] },
      DEMO_NOW,
    )(marked);
    expect(visitIn(after, coming.id)).toMatchObject({
      serviceId: otherService.id,
      roomId: otherService.roomId,
      startsAt: '2026-12-19T11:00:00+02:00',
      reminder: null,
      reminderAt: null,
    });
    expect(visitRestored(visitIn(marked, coming.id))(after)).toEqual(marked);
  });

  it('cancels a visit, which stays in the history', () => {
    const after = cancelled(coming.id, DEMO_NOW)(demoData);
    expect(visitIn(after, coming.id).status).toBe('cancelled');
    expect(after.appointments).toHaveLength(demoData.appointments.length);
  });

  it('never moves or cancels a visit of a day gone by, a missing one or one to a missing procedure', () => {
    const to = { serviceId: service.id, startsAt: past.startsAt, addons: [] };
    expect(() => cancelled(past.id, DEMO_NOW)(demoData)).toThrow('can no longer be changed');
    expect(() => moved(past.id, to, DEMO_NOW)(demoData)).toThrow('can no longer be changed');
    expect(() => cancelled('nobody', DEMO_NOW)(demoData)).toThrow('No appointment nobody');
    expect(() => moved(coming.id, { ...to, serviceId: 'none' }, DEMO_NOW)(demoData)).toThrow('No service none');
  });

  it('marks a reminder with its moment and takes it off without one', () => {
    const marked = reminderSet(coming.id, 'no_answer', DEMO_NOW)(demoData);
    expect(visitIn(marked, coming.id)).toMatchObject({ reminder: 'no_answer', reminderAt: DEMO_NOW });
    expect(visitIn(reminderSet(coming.id, null, DEMO_NOW)(marked), coming.id)).toMatchObject({
      reminder: null,
      reminderAt: null,
    });
  });

  it('changes the add-ons of a past visit, not of a cancelled one', () => {
    expect(visitIn(addonsChanged(past.id, [])(demoData), past.id).addons).toEqual([]);
    const gone = cancelled(coming.id, DEMO_NOW)(demoData);
    expect(() => addonsChanged(coming.id, [])(gone)).toThrow('is cancelled');
  });

  it('renames a person, and only one the records have', () => {
    const renamed = { ...known, name: 'Нове Ім’я' };
    expect(patientUpdated(renamed)(demoData).patients).toContainEqual(renamed);
    expect(() => patientUpdated({ ...known, id: 'nobody' })(demoData)).toThrow('No patient nobody');
  });
});

describe('a change of the settings and its "Відмінити"', () => {
  const applied = (change: ClinicChange, state: StoredData): StoredData => {
    const next = clinicChanged(change)(state);
    if (!next) throw new Error('A plain settings change is never outdated');
    return next;
  };

  it('keeps the people, and the revert puts back only what the change wrote', () => {
    const without = applied((state) => ({ ...state, closures: [], appointments: state.appointments }), demoData);
    expect(without.patients).toBe(demoData.patients);

    const closure = { id: 'closure-1', roomId: null, kind: 'days' as const, from: '2026-12-22', to: '2026-12-23' };
    const after = applied((state) => ({ ...state, closures: [...state.closures, closure] }), demoData);
    const revert = revertOf(demoData, after);
    // A visit cancelled meanwhile stays cancelled: the revert touches only the closure.
    const meanwhile = cancelled(coming.id, DEMO_NOW)(after);
    const undone = applied(changesFrom(revert.base, revert.next), meanwhile);
    expect(undone.closures).toEqual(demoData.closures);
    expect(visitIn(undone, coming.id).status).toBe('cancelled');
  });
});

describe('a correction in the database', () => {
  let db: ReturnType<typeof nodeDb>;

  beforeEach(async () => {
    db = nodeDb();
    await migrate(db);
    await saveChanges(db, EMPTY_DATA, demoData);
  });

  afterEach(() => db.close());

  it('lands as one save: the new visit in, the old visit and its new person out', async () => {
    const first = bookOn(demoData, stranger, null);
    await saveChanges(db, demoData, first.after);
    const { booking, after } = bookOn(first.after, { id: known.id }, first.booking, counter('b'));
    await saveChanges(db, first.after, after);

    const stored = await loadAll(db);
    expect(stored.patients.some(({ id }) => id === first.booking.patientId)).toBe(false);
    expect(stored.appointments.some(({ id }) => first.booking.appointmentIds.includes(id))).toBe(false);
    expect(stored.appointments.some(({ id }) => booking.appointmentIds.includes(id))).toBe(true);
  });
});
