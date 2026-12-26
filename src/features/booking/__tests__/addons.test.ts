import { describe, expect, it } from '@jest/globals';

import type { Service, ServiceAddon } from '@/data/types';

import { addonsOf, picksOf, sameAddons, togglePick, withPicks } from '../addons';

const service: Service = {
  id: 'svc',
  roomId: 'room',
  name: 'Гастроскопія',
  durationMin: 30,
  priceKop: 180_000,
  hidden: false,
};
const addon = (id: string, extra: Partial<ServiceAddon> = {}): ServiceAddon => ({
  id,
  serviceId: 'svc',
  name: id,
  durationMin: 10,
  priceKop: 40_000,
  hidden: false,
  ...extra,
});
const catalogue = [
  addon('biopsy'),
  addon('sedation', { durationMin: null }),
  addon('old', { hidden: true }),
  addon('x', { serviceId: 'other' }),
];

describe('add-ons ticked on step 2', () => {
  it('offers the shown add-ons of the procedure only', () => {
    expect(addonsOf(catalogue, 'svc').map(({ id }) => id)).toEqual(['biopsy', 'sedation']);
  });

  it('keeps the ticks in the clinic order, as the visit will', () => {
    expect(picksOf(catalogue, ['sedation', 'biopsy']).map(({ id }) => id)).toEqual(['biopsy', 'sedation']);
  });

  it('adds their minutes and prices to the procedure, an empty one adding nothing', () => {
    const total = withPicks(service, picksOf(catalogue, ['biopsy', 'sedation']));
    expect(total).toEqual({ ...service, durationMin: 40, priceKop: 260_000 });
  });
});

describe('ticking an add-on on a booked visit', () => {
  it('puts a new tick in the clinic order and keeps an old pick as the visit has it', () => {
    const old = { id: 'gone', name: 'Старе', minutes: 5, priceKop: 1 };
    const ticked = togglePick(catalogue, [old, ...picksOf(catalogue, ['sedation'])], 'biopsy');
    expect(ticked.map(({ id }) => id)).toEqual(['gone', 'biopsy', 'sedation']);
    expect(ticked[0]).toBe(old);
    expect(togglePick(catalogue, ticked, 'gone').map(({ id }) => id)).toEqual(['biopsy', 'sedation']);
  });

  it('compares picks whatever their order', () => {
    expect(sameAddons(picksOf(catalogue, ['biopsy', 'sedation']), picksOf(catalogue, ['sedation', 'biopsy']))).toBe(
      true,
    );
    expect(sameAddons(picksOf(catalogue, ['biopsy']), [])).toBe(false);
  });
});
