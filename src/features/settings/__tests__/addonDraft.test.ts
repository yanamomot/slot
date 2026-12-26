import { describe, expect, it } from '@jest/globals';

import type { ServiceAddon } from '@/data/types';

import { addonDraftsOf, addonNameMissing, addonsOfDrafts, type AddonDraft } from '../addonDraft';

const addon = (id: string, extra: Partial<ServiceAddon> = {}): ServiceAddon => ({
  id,
  serviceId: 'svc',
  name: `Доповнення ${id}`,
  durationMin: 10,
  priceKop: 50_000,
  hidden: false,
  ...extra,
});
const draft = (extra: Partial<AddonDraft>): AddonDraft => ({ id: 'a', name: '', minutes: '', price: '', ...extra });

describe('add-on drafts of a procedure', () => {
  it('edits the visible add-ons of the procedure only, minutes and hryvnias as text', () => {
    const drafts = addonDraftsOf(
      [
        addon('a'),
        addon('hidden', { hidden: true }),
        addon('other', { serviceId: 'x' }),
        addon('b', { durationMin: null, priceKop: null }),
      ],
      'svc',
    );
    expect(drafts).toEqual([
      { id: 'a', name: 'Доповнення a', minutes: '10', price: '500' },
      { id: 'b', name: 'Доповнення b', minutes: '', price: '' },
    ]);
  });

  it('needs a name only once minutes or a price are typed', () => {
    expect(addonNameMissing(draft({}))).toBe(false);
    expect(addonNameMissing(draft({ name: '  ' }))).toBe(false);
    expect(addonNameMissing(draft({ minutes: '10' }))).toBe(true);
    expect(addonNameMissing(draft({ price: '0' }))).toBe(true);
  });

  it('saves the filled rows: empty or 0 minutes add no time, an empty price is none, 0 ₴ is free', () => {
    const saved = addonsOfDrafts(
      [
        draft({ id: 'a', name: ' Біопсія ', minutes: '15', price: '400' }),
        draft({ id: 'blank' }),
        draft({ id: 'b', name: 'Наркоз', minutes: '0', price: '' }),
        draft({ id: 'c', name: 'Фото', price: '0' }),
      ],
      'svc',
    );
    expect(saved).toEqual([
      { id: 'a', serviceId: 'svc', name: 'Біопсія', durationMin: 15, priceKop: 40_000, hidden: false },
      { id: 'b', serviceId: 'svc', name: 'Наркоз', durationMin: null, priceKop: null, hidden: false },
      { id: 'c', serviceId: 'svc', name: 'Фото', durationMin: null, priceKop: 0, hidden: false },
    ]);
  });
});
