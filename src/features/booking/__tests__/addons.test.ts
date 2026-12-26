import { describe, expect, it } from '@jest/globals';

import type { Service, ServiceAddon } from '@/data/types';

import { addonRowsOf, addonsOf, picksOf, sameAddons, toggleRow, withPicks } from '../addons';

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
  it("shows the visit's add-ons as it keeps them, a hidden one included, after the ones offered now", () => {
    // Biopsy has cost more since the visit was booked; the hidden one is still on the visit.
    const keptBiopsy = { id: 'biopsy', name: 'biopsy', minutes: 10, priceKop: 30_000 };
    const keptOld = { id: 'old', name: 'old', minutes: 10, priceKop: 40_000 };
    const rows = addonRowsOf(catalogue, 'svc', [keptBiopsy, keptOld]);
    expect(rows.map(({ id }) => id)).toEqual(['biopsy', 'sedation', 'old']);
    expect(rows[0]).toBe(keptBiopsy);
    expect(rows[1]).toEqual({ id: 'sedation', name: 'sedation', minutes: null, priceKop: 40_000 });
  });

  it('ticks and unticks a row in the order of the rows, a hidden one too', () => {
    const rows = addonRowsOf(catalogue, 'svc', [{ id: 'old', name: 'old', minutes: 10, priceKop: 40_000 }]);
    const unticked = toggleRow(rows, rows, 'old');
    expect(unticked.map(({ id }) => id)).toEqual(['biopsy', 'sedation']);
    expect(toggleRow(rows, unticked.slice(1), 'old').map(({ id }) => id)).toEqual(['sedation', 'old']);
    expect(toggleRow(rows, [], 'biopsy')).toEqual([rows[0]]);
  });

  it('compares picks whatever their order', () => {
    expect(sameAddons(picksOf(catalogue, ['biopsy', 'sedation']), picksOf(catalogue, ['sedation', 'biopsy']))).toBe(
      true,
    );
    expect(sameAddons(picksOf(catalogue, ['biopsy']), [])).toBe(false);
  });
});
