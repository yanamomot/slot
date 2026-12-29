import { describe, expect, it } from '@jest/globals';

import { closeEdgeOf, isCloseDraftChanged, newCloseDraft } from '../closeDraft';

const TODAY = '2026-12-15';
const TWO_ROOMS = ['endo', 'us'];

describe('newCloseDraft', () => {
  it('opens on whole days with no room chosen', () => {
    expect(newCloseDraft(TODAY, TWO_ROOMS)).toMatchObject({ mode: 'days', room: null, from: TODAY, to: TODAY });
  });

  it('has the only room chosen already', () => {
    expect(newCloseDraft(TODAY, ['endo']).room).toBe('endo');
  });
});

describe('isCloseDraftChanged', () => {
  it('is false for the form as it opens', () => {
    expect(isCloseDraftChanged(newCloseDraft(TODAY, TWO_ROOMS), TODAY, TWO_ROOMS)).toBe(false);
    expect(isCloseDraftChanged(newCloseDraft(TODAY, ['endo']), TODAY, ['endo'])).toBe(false);
  });

  it('is true once a room, the kind or a day is chosen', () => {
    const fresh = newCloseDraft(TODAY, TWO_ROOMS);
    expect(isCloseDraftChanged({ ...fresh, room: 'all' }, TODAY, TWO_ROOMS)).toBe(true);
    expect(isCloseDraftChanged({ ...fresh, mode: 'time' }, TODAY, TWO_ROOMS)).toBe(true);
    expect(isCloseDraftChanged({ ...fresh, to: '2026-12-18' }, TODAY, TWO_ROOMS)).toBe(true);
  });
});

describe('closeEdgeOf', () => {
  it('keeps the edge a calendar link names', () => {
    expect([closeEdgeOf('from'), closeEdgeOf('to'), closeEdgeOf('day')]).toEqual(['from', 'to', 'day']);
  });

  it('takes anything else as the day of a part-of-day closure', () => {
    for (const value of [undefined, '', 'From', 'TO', 'end']) expect(closeEdgeOf(value)).toBe('day');
  });
});
