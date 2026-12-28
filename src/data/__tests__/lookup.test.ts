import { describe, expect, it } from '@jest/globals';

import { byId, lookup, lookupIn } from '../lookup';

const items = [
  { id: 'a', name: 'First' },
  { id: 'b', name: 'Second' },
];

describe('lookups', () => {
  it('finds an item by id, in the list and through the map', () => {
    expect(lookup(items, 'b', 'item').name).toBe('Second');
    expect(lookupIn(byId(items), 'b', 'item').name).toBe('Second');
  });

  it('throws on a missing id, as missing data is a bug', () => {
    expect(() => lookup(items, 'c', 'item')).toThrow('No item c');
    expect(() => lookupIn(byId(items), 'c', 'item')).toThrow('No item c');
  });
});
