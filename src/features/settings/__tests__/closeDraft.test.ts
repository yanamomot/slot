import { describe, expect, it } from '@jest/globals';

import { isCloseDraftChanged, newCloseDraft } from '../closeDraft';

const TODAY = '2026-12-15';

describe('isCloseDraftChanged', () => {
  it('is false for the form as it opens', () => {
    expect(isCloseDraftChanged(newCloseDraft(TODAY), TODAY)).toBe(false);
  });

  it('is true once a room, the kind or a day is chosen', () => {
    const fresh = newCloseDraft(TODAY);
    expect(isCloseDraftChanged({ ...fresh, room: 'all' }, TODAY)).toBe(true);
    expect(isCloseDraftChanged({ ...fresh, mode: 'days' }, TODAY)).toBe(true);
    expect(isCloseDraftChanged({ ...fresh, to: '2026-12-18' }, TODAY)).toBe(true);
  });
});
