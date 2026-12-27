import { describe, expect, it } from '@jest/globals';

import { pickOf } from '@/data/addons';
import { appointments, rooms, serviceAddons, services } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import type { Appointment } from '@/data/types';

import { againTicks } from '../again';

const clinic = { rooms, services, serviceAddons };
const [sample] = appointments;
if (!sample) throw new Error('No demo visit');
const missed: Appointment = { ...sample, serviceId: demoId('svc-gastro'), addons: [] };
const gastroAddons = serviceAddons.filter(({ serviceId }) => serviceId === demoId('svc-gastro'));

describe('"Записати знову"', () => {
  it('ticks the missed procedure and its add-ons', () => {
    const addons = gastroAddons.map(pickOf);
    expect(againTicks({ ...missed, addons }, clinic)).toEqual({
      serviceIds: [demoId('svc-gastro')],
      addonIds: { [demoId('svc-gastro')]: addons.map(({ id }) => id) },
    });
  });

  it('leaves out an add-on hidden since', () => {
    const [first] = gastroAddons;
    if (!first) throw new Error('No demo add-on');
    const hidden = serviceAddons.map((addon) => (addon.id === first.id ? { ...addon, hidden: true } : addon));
    const { addonIds } = againTicks({ ...missed, addons: [pickOf(first)] }, { ...clinic, serviceAddons: hidden });
    expect(addonIds).toEqual({ [demoId('svc-gastro')]: [] });
  });

  it('ticks nothing when the procedure is hidden', () => {
    const hidden = services.map((item) => (item.id === missed.serviceId ? { ...item, hidden: true } : item));
    expect(againTicks(missed, { ...clinic, services: hidden })).toEqual({ serviceIds: [], addonIds: {} });
  });

  it('ticks nothing when its room is hidden', () => {
    const hidden = rooms.map((room) => (room.id === demoId('room-endo') ? { ...room, hidden: true } : room));
    expect(againTicks(missed, { ...clinic, rooms: hidden })).toEqual({ serviceIds: [], addonIds: {} });
  });

  it('ticks nothing without a missed visit', () => {
    expect(againTicks(undefined, clinic)).toEqual({ serviceIds: [], addonIds: {} });
  });
});
