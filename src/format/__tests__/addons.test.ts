import { describe, expect, it } from '@jest/globals';

import { addonExtra, serviceLabel } from '../addons';

describe('a procedure with its add-ons', () => {
  it('is the name alone without add-ons', () => {
    expect(serviceLabel('Гастроскопія', [])).toBe('Гастроскопія');
  });

  it('lists the add-ons after a plus, lower case unless an abbreviation', () => {
    expect(serviceLabel('Гастроскопія', [{ name: 'Біопсія' }, { name: 'Наркоз' }, { name: 'УЗІ печінки' }])).toBe(
      'Гастроскопія + біопсія, наркоз, УЗІ печінки',
    );
  });
});

describe('what an add-on adds', () => {
  it('shows the minutes and the price it has, and nothing without either', () => {
    // Spaces here are non-breaking ones of different kinds; the words are what is checked.
    expect(addonExtra(15, 40_000)?.replace(/\s/g, ' ')).toBe('+15 хв · +400 ₴');
    expect(addonExtra(null, 40_000)?.replace(/\s/g, ' ')).toBe('+400 ₴');
    expect(addonExtra(null, null)).toBeUndefined();
  });
});
