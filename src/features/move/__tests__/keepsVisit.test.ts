import { describe, expect, it } from '@jest/globals';

import { appointments } from '@/data/demo';
import { dayKeyOf, formatTime } from '@/format/date';

import { keepsVisit } from '../keepsVisit';

const [visit] = appointments;
if (!visit) throw new Error('The demo day has visits');
const same = {
  serviceId: visit.serviceId,
  slot: { day: dayKeyOf(visit.startsAt), time: formatTime(visit.startsAt) },
  addons: visit.addons,
};

describe('a move to where the visit already is', () => {
  it('changes nothing with the same procedure, time and add-ons', () => {
    expect(keepsVisit(visit, same)).toBe(true);
  });

  it('is a move with another time, procedure or add-ons', () => {
    expect(keepsVisit(visit, { ...same, slot: { ...same.slot, time: '13:00' } })).toBe(false);
    expect(keepsVisit(visit, { ...same, serviceId: 'other' })).toBe(false);
    expect(keepsVisit(visit, { ...same, addons: [{ id: 'a', name: 'Біопсія', minutes: 15, priceKop: null }] })).toBe(
      false,
    );
  });
});
