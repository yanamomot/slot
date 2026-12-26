import { describe, expect, it } from '@jest/globals';

import { appointments, closures, patients, rooms, services, workingHours, dailyBreaks } from '@/data/demo';

import { diffById } from '../diff';
import {
  appointmentOf,
  appointmentRow,
  closureOf,
  closureRow,
  dailyBreakOf,
  dailyBreakRow,
  patientOf,
  patientRow,
  roomOf,
  roomRow,
  serviceAddonOf,
  serviceAddonRow,
  serviceOf,
  serviceRow,
  workingHoursOf,
  workingHoursRow,
} from '../rows';

describe('table rows', () => {
  it('give back every demo row unchanged', () => {
    expect(rooms.map((item) => roomOf(roomRow(item)))).toEqual(rooms);
    expect(workingHours.map((item) => workingHoursOf(workingHoursRow(item)))).toEqual(workingHours);
    expect(dailyBreaks.map((item) => dailyBreakOf(dailyBreakRow(item)))).toEqual(dailyBreaks);
    expect(services.map((item) => serviceOf(serviceRow(item)))).toEqual(services);
    expect(patients.map((item) => patientOf(patientRow(item)))).toEqual(patients);
    expect(appointments.map((item) => appointmentOf(appointmentRow(item)))).toEqual(appointments);
    expect(closures.map((item) => closureOf(closureRow(item)))).toEqual(closures);
  });

  it('keeps a part of a day apart from whole days', () => {
    const part = { id: 'c', roomId: null, kind: 'time', day: '2026-12-16', start: '12:00', end: '13:00' } as const;
    expect(closureRow(part)).toMatchObject({ date_from: '2026-12-16', date_to: '2026-12-16', start: '12:00' });
    expect(closureOf(closureRow(part))).toEqual(part);
  });

  it('maps the weekday of a break, an add-on and the add-ons of a visit both ways', () => {
    const lunch = { id: 'b', roomId: 'r', weekday: 2, start: '12:00', end: '12:30' } as const;
    expect(dailyBreakRow(lunch)).toMatchObject({ room_id: 'r', weekday: 2 });
    expect(dailyBreakOf(dailyBreakRow(lunch))).toEqual(lunch);
    const sedation = { id: 'a', serviceId: 's', name: 'Наркоз', durationMin: null, priceKop: 120_000, hidden: true };
    expect(serviceAddonRow(sedation)).toEqual({
      id: 'a',
      service_id: 's',
      name: 'Наркоз',
      duration_min: null,
      price_kop: 120_000,
      hidden: 1,
    });
    expect(serviceAddonOf(serviceAddonRow(sedation))).toEqual(sedation);
    const first = appointments[0];
    if (!first) throw new Error('The demo has no visits');
    const visit = { ...first, addons: [{ id: 'a', name: 'Наркоз', minutes: null, priceKop: 120_000 }] };
    expect(appointmentRow(visit).addons).toBe('[{"id":"a","name":"Наркоз","minutes":null,"priceKop":120000}]');
    expect(appointmentOf(appointmentRow(visit))).toEqual(visit);
  });

  it('refuses values the app never writes', () => {
    expect(() => dailyBreakOf({ id: 'b', room_id: 'r', weekday: 0, start: '12:00', end: '13:00' })).toThrow(
      'Bad weekday 0',
    );
    expect(() => roomOf({ id: 'r', name: 'X', color: 'yellow', hidden: 0 })).toThrow('Bad color yellow');
    expect(() => roomOf({ id: 'r', name: 'X', color: 'blue', hidden: 2 })).toThrow('Bad hidden 2');
    const first = appointments[0];
    if (!first) throw new Error('The demo has no visits');
    const row = appointmentRow(first);
    expect(() => appointmentOf({ ...row, status: 'lost' })).toThrow('Bad status lost');
    expect(() => appointmentOf({ ...row, addons: '{}' })).toThrow('Bad add-ons');
    expect(() =>
      closureOf({
        id: 'c',
        room_id: null,
        date_from: '2026-12-16',
        date_to: '2026-12-17',
        start: '12:00',
        end: '13:00',
      }),
    ).toThrow('Bad time');
  });
});

describe('diffById', () => {
  const a = { id: 'a', v: 1 };
  const b = { id: 'b', v: 1 };

  it('finds new, changed and removed rows, and leaves the rest', () => {
    const changed = { id: 'b', v: 2 };
    const added = { id: 'c', v: 1 };
    expect(diffById([a, b], [a, changed, added])).toEqual({ upserts: [changed, added], removedIds: [] });
    expect(diffById([a, b], [b])).toEqual({ upserts: [], removedIds: ['a'] });
  });

  it('writes nothing when nothing changed', () => {
    expect(diffById([a, b], [a, b])).toEqual({ upserts: [], removedIds: [] });
  });
});
