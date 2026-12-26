import { describe, expect, it } from '@jest/globals';

import { addonMinutes, addonPriceKop, parseAddonPicks, pickOf } from '../addons';
import type { AddonPick } from '../types';

const biopsy: AddonPick = { id: 'a1', name: 'Біопсія', minutes: 10, priceKop: 50_000 };
const sedation: AddonPick = { id: 'a2', name: 'Наркоз', minutes: null, priceKop: 120_000 };

describe('parseAddonPicks', () => {
  it('round-trips a list in its order', () => {
    expect(parseAddonPicks(JSON.stringify([biopsy, sedation]))).toEqual([biopsy, sedation]);
    expect(parseAddonPicks('[]')).toEqual([]);
  });

  it('throws on a malformed list', () => {
    expect(() => parseAddonPicks('{}')).toThrow('add-ons');
    expect(() => parseAddonPicks('[{"id":"a"}]')).toThrow('name');
    expect(() => parseAddonPicks('not json')).toThrow('add-ons');
  });
});

describe('the sums of add-ons', () => {
  it('count an absent value as nothing', () => {
    expect(addonMinutes([biopsy, sedation])).toBe(10);
    expect(addonPriceKop([biopsy, sedation])).toBe(170_000);
    expect(addonMinutes([])).toBe(0);
  });
});

describe('pickOf', () => {
  it('copies what the visit keeps', () => {
    expect(
      pickOf({ id: 'a1', serviceId: 's', name: 'Біопсія', durationMin: 10, priceKop: 50_000, hidden: false }),
    ).toEqual(biopsy);
  });
});
