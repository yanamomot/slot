import { describe, expect, it } from '@jest/globals';

import { appointments, closures, dailyBreaks, rooms, services, workingHours } from '@/data/demo';
import type { ClinicState, ServiceAddon } from '@/data/types';

import {
  durationDraftOf,
  durationOf,
  lengthForBooked,
  serviceBlocker,
  withAddons,
  withLengthForBooked,
  withService,
} from '../service';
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

describe('add-ons of a procedure', () => {
  const addon = (id: string, extra: Partial<ServiceAddon> = {}): ServiceAddon => ({
    id,
    serviceId: gastro.id,
    name: `Доповнення ${id}`,
    durationMin: 10,
    priceKop: 50_000,
    hidden: false,
    ...extra,
  });
  const [visit] = booked;
  if (!visit) throw new Error('Need a booked gastroscopy');
  const withPicked: ClinicState = {
    ...clinic,
    serviceAddons: [addon('used'), addon('unused'), addon('other', { serviceId: demoId('svc-colono') })],
    appointments: clinic.appointments.map((item) =>
      item.id === visit.id
        ? { ...item, addons: [{ id: 'used', name: 'Біопсія', minutes: 10, priceKop: 50_000 }] }
        : item,
    ),
  };

  it('hides a removed add-on a visit has, drops one no visit has, and leaves other procedures alone', () => {
    const saved = withAddons(withPicked, gastro.id, [addon('new')]);
    expect(saved.serviceAddons).toEqual([
      addon('used', { hidden: true }),
      addon('other', { serviceId: demoId('svc-colono') }),
      addon('new'),
    ]);
  });

  it('keeps an edited add-on in its place', () => {
    const saved = withAddons(withPicked, gastro.id, [addon('used', { name: 'Біопсія' }), addon('unused')]);
    expect(saved.serviceAddons.map(({ id, name }) => [id, name])).toEqual([
      ['used', 'Біопсія'],
      ['unused', 'Доповнення unused'],
      ['other', 'Доповнення other'],
    ]);
  });

  it('keeps a hidden add-on, which the screen does not show', () => {
    const hidden = addon('old', { hidden: true });
    const saved = withAddons({ ...withPicked, serviceAddons: [hidden] }, gastro.id, []);
    expect(saved.serviceAddons).toEqual([hidden]);
  });

  it('gives booked visits the new length with their own add-on minutes on top', () => {
    const saved = withLengthForBooked(withPicked, { ...gastro, durationMin: 45 }, new Set([visit.id]));
    expect(saved.appointments.find(({ id }) => id === visit.id)?.durationMin).toBe(55);
  });

  it('an add-on without minutes or price changes nothing', () => {
    const bare = {
      ...withPicked,
      appointments: clinic.appointments.map((item) =>
        item.id === visit.id ? { ...item, addons: [{ id: 'x', name: 'Наркоз', minutes: null, priceKop: null }] } : item,
      ),
    };
    const saved = withLengthForBooked(bare, { ...gastro, durationMin: 45 }, new Set([visit.id]));
    expect(saved.appointments.find(({ id }) => id === visit.id)).toMatchObject({
      durationMin: 45,
      priceKop: visit.priceKop,
    });
  });
});

describe('serviceBlocker', () => {
  const form = {
    roomId: demoId('room-us'),
    name: 'УЗІ',
    duration: { hours: '0', minutes: '30' },
    price: '500',
    addons: [],
  };

  it('names the first thing missing', () => {
    expect(serviceBlocker({ ...form, roomId: null, name: '' })).toBe('Виберіть кабінет');
    expect(serviceBlocker({ ...form, name: '  ' })).toBe('Напишіть назву послуги');
    expect(serviceBlocker({ ...form, duration: { hours: '', minutes: '0' } })).toBe('Напишіть тривалість');
    expect(serviceBlocker({ ...form, price: '' })).toBe('Напишіть ціну');
    const nameless = { id: 'a', name: '', minutes: '10', price: '' };
    expect(serviceBlocker({ ...form, addons: [nameless] })).toBe('Напишіть назву доповнення');
  });

  it('lets a complete procedure through', () => {
    expect(serviceBlocker(form)).toBeNull();
  });

  it('stops a length the fields cannot mean: 60 minutes or more, more hours than a procedure takes', () => {
    expect(serviceBlocker({ ...form, duration: { hours: '1', minutes: '60' } })).toBe('Хвилин має бути до 59');
    expect(serviceBlocker({ ...form, duration: { hours: '1', minutes: '59' } })).toBeNull();
    expect(serviceBlocker({ ...form, duration: { hours: '5', minutes: '' } })).toBe('Годин має бути до 4');
    expect(serviceBlocker({ ...form, duration: { hours: '4', minutes: '' } })).toBeNull();
  });
});

describe('durationOf', () => {
  it('counts the typed hours and minutes, an empty field as none', () => {
    expect(durationOf({ hours: '1', minutes: '30' })).toBe(90);
    expect(durationOf({ hours: '', minutes: '45' })).toBe(45);
    expect(durationOf({ hours: '2', minutes: '' })).toBe(120);
  });

  it('opens a saved length in the two fields', () => {
    expect(durationDraftOf(90)).toEqual({ hours: '1', minutes: '30' });
    expect(durationDraftOf(45)).toEqual({ hours: '0', minutes: '45' });
  });
});

describe('lengthForBooked', () => {
  it('gives the new length to every coming visit there is at the save, one that arrived meanwhile too', () => {
    const [sample] = appointments;
    if (!sample) throw new Error('No demo visit');
    const arrived = {
      ...sample,
      id: 'apt-arrived',
      serviceId: demoId('svc-gastro'),
      addons: [],
      startsAt: '2026-12-17T09:00:00+02:00',
      durationMin: 30,
      status: 'active' as const,
    };
    const past = { ...arrived, id: 'apt-past', startsAt: '2026-12-14T09:00:00+02:00' };
    const gastro = services.find(({ id }) => id === demoId('svc-gastro'));
    if (!gastro) throw new Error('No demo service');
    const change = lengthForBooked(
      (current) => withService(current, { ...gastro, durationMin: 45 }),
      gastro.id,
      '2026-12-15T10:00:00+02:00',
    );
    const saved = change({
      rooms,
      services,
      serviceAddons: [],
      workingHours,
      dailyBreaks,
      closures,
      appointments: [arrived, past],
    });
    expect(saved.appointments.map(({ durationMin }) => durationMin)).toEqual([45, 30]);
  });
});
