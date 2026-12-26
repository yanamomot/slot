import { describe, expect, it } from '@jest/globals';

import { serviceLabel } from '../addons';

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
