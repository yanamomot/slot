import { describe, expect, it } from '@jest/globals';

import { appointments, closures, dailyBreaks, rooms, services, workingHours } from '@/data/demo';
import type { ClinicState, ServiceAddon } from '@/data/types';

import { withAddons, withLengthForBooked, withService } from '../service';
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

  const shown = new Set(['used', 'unused']);

  it('hides a removed add-on a visit has, drops one no visit has, and leaves other procedures alone', () => {
    const saved = withAddons(withPicked, gastro.id, [addon('new')], shown);
    expect(saved.serviceAddons).toEqual([
      addon('used', { hidden: true }),
      addon('other', { serviceId: demoId('svc-colono') }),
      addon('new'),
    ]);
  });

  it('keeps an edited add-on in its place', () => {
    const saved = withAddons(withPicked, gastro.id, [addon('used', { name: 'Біопсія' }), addon('unused')], shown);
    expect(saved.serviceAddons.map(({ id, name }) => [id, name])).toEqual([
      ['used', 'Біопсія'],
      ['unused', 'Доповнення unused'],
      ['other', 'Доповнення other'],
    ]);
  });

  it('keeps an add-on a sync brought in while the screen was open', () => {
    const synced = { ...withPicked, serviceAddons: [...withPicked.serviceAddons, addon('synced')] };
    const saved = withAddons(synced, gastro.id, [addon('used'), addon('unused')], shown);
    expect(saved.serviceAddons.map(({ id }) => id)).toContain('synced');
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
