import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import {
  addonsChanged,
  attendedSet,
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
  type StillFree,
} from '../changes';
import { changesFrom, revertOf, type ClinicChange } from '../clinicChange';
import type { GuardedChange } from '../commit';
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
const free: StillFree = () => true;

/** A change written at `now` that must fit the data. */
const apply = (change: GuardedChange, state: StoredData, now = DEMO_NOW): StoredData => {
  const next = change(state, now);
  if (!next) throw new Error('The change was outdated');
  return next;
};

/** A booking saved on the demo day, as `book` does it. */
const bookOn = (state: StoredData, patient: BookingPatient, replacing: Booking | null, newId = counter()) => {
  const booking = newBooking(patient, items.length, newId, replacing);
  return { booking, after: apply(booked(patient, items, booking, replacing, free), state) };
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
    expect(apply(unbooked(booking), after)).toEqual(demoData);
  });

  it('saves nothing when the times are no longer free at the write, judged without the booking it corrects', () => {
    const first = bookOn(demoData, stranger, null);
    const seen: string[][] = [];
    const taken: StillFree = (others, now) => {
      seen.push(
        others.map(({ id }) => id),
        [now],
      );
      return false;
    };
    const booking = newBooking({ id: known.id }, items.length, counter('b'), first.booking);
    expect(
      booked({ id: known.id }, items, booking, first.booking, taken)(first.after, '2026-12-15T11:00:00+02:00'),
    ).toBeNull();
    expect(seen).toEqual([demoData.appointments.map(({ id }) => id), ['2026-12-15T11:00:00+02:00']]);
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
    const marked = apply(reminderSet(coming.id, 'confirmed'), demoData);
    const after = apply(
      moved(coming.id, { serviceId: otherService.id, startsAt: '2026-12-19T11:00:00+02:00', addons: [] }, free),
      marked,
    );
    expect(visitIn(after, coming.id)).toMatchObject({
      serviceId: otherService.id,
      roomId: otherService.roomId,
      startsAt: '2026-12-19T11:00:00+02:00',
      reminder: null,
      reminderAt: null,
    });
    expect(apply(visitRestored(visitIn(marked, coming.id)), after)).toEqual(marked);
  });

  it('cancels a visit, which stays in the history', () => {
    const after = apply(cancelled(coming.id), demoData);
    expect(visitIn(after, coming.id).status).toBe('cancelled');
    expect(after.appointments).toHaveLength(demoData.appointments.length);
  });

  it('is outdated for a visit that by the write is of a day gone by, cancelled or gone', () => {
    const to = { serviceId: service.id, startsAt: coming.startsAt, addons: [] };
    const gone = apply(cancelled(coming.id), demoData);
    // Long after the day of any demo visit.
    const daysLater = '2027-06-01T08:00:00+03:00';
    for (const change of [cancelled(past.id), moved(past.id, to, free), visitRestored({ ...coming, id: 'nobody' })]) {
      expect(change(demoData, DEMO_NOW)).toBeNull();
    }
    expect(cancelled(coming.id)(demoData, daysLater)).toBeNull();
    expect(moved(coming.id, to, free)(gone, DEMO_NOW)).toBeNull();
    expect(cancelled(coming.id)(gone, DEMO_NOW)).toBeNull();
    expect(addonsChanged(coming.id, [])(gone, DEMO_NOW)).toBeNull();
  });

  it('is outdated for any change of a visit that is no longer in the data', () => {
    const removed = { ...demoData, appointments: demoData.appointments.filter(({ id }) => id !== coming.id) };
    const to = { serviceId: service.id, startsAt: coming.startsAt, addons: [] };
    const changes = [
      attendedSet(coming.id, true),
      reminderSet(coming.id, 'confirmed'),
      moved(coming.id, to, free),
      cancelled(coming.id),
      addonsChanged(coming.id, []),
    ];
    expect(changes.map((change) => change(removed, DEMO_NOW))).toEqual([null, null, null, null, null]);
  });

  it('moves only to a time still free at the write, judged without the visit itself', () => {
    const to = { serviceId: service.id, startsAt: coming.startsAt, addons: [] };
    const others: string[][] = [];
    const taken: StillFree = (rest) => {
      others.push(rest.map(({ id }) => id));
      return false;
    };
    expect(moved(coming.id, to, taken)(demoData, DEMO_NOW)).toBeNull();
    expect(others).toEqual([demoData.appointments.filter(({ id }) => id !== coming.id).map(({ id }) => id)]);
  });

  it('throws a move to a procedure the records do not have: the screens offer only theirs', () => {
    const to = { serviceId: 'none', startsAt: coming.startsAt, addons: [] };
    expect(() => moved(coming.id, to, free)(demoData, DEMO_NOW)).toThrow('No service none');
  });

  it('marks a reminder with the moment of the write and takes it off without one', () => {
    const later = '2026-12-15T12:30:00+02:00';
    const marked = apply(reminderSet(coming.id, 'no_answer'), demoData, later);
    expect(visitIn(marked, coming.id)).toMatchObject({ reminder: 'no_answer', reminderAt: later });
    expect(visitIn(apply(reminderSet(coming.id, null), marked), coming.id)).toMatchObject({
      reminder: null,
      reminderAt: null,
    });
  });

  it('changes the add-ons of a past visit', () => {
    expect(visitIn(apply(addonsChanged(past.id, []), demoData), past.id).addons).toEqual([]);
  });

  it('renames a person, and only one the records have', () => {
    const renamed = { ...known, name: 'Нове Ім’я' };
    expect(apply(patientUpdated(renamed), demoData).patients).toContainEqual(renamed);
    expect(() => patientUpdated({ ...known, id: 'nobody' })(demoData, DEMO_NOW)).toThrow('No patient nobody');
  });
});

describe('a change of the settings and its "Відмінити"', () => {
  const applied = (change: ClinicChange, state: StoredData): StoredData => apply(clinicChanged(change), state);

  it('keeps the people, and the revert puts back only what the change wrote', () => {
    const without = applied((state) => ({ ...state, closures: [], appointments: state.appointments }), demoData);
    expect(without.patients).toBe(demoData.patients);

    const closure = { id: 'closure-1', roomId: null, kind: 'days' as const, from: '2026-12-22', to: '2026-12-23' };
    const after = applied((state) => ({ ...state, closures: [...state.closures, closure] }), demoData);
    const revert = revertOf(demoData, after);
    // A visit cancelled meanwhile stays cancelled: the revert touches only the closure.
    const meanwhile = apply(cancelled(coming.id), after);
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
