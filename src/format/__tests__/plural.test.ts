import { describe, expect, it } from '@jest/globals';

import { countAppointments } from '../plural';

describe('countAppointments', () => {
  it.each([
    [1, '1 запис'],
    [3, '3 записи'],
    [9, '9 записів'],
    [11, '11 записів'],
    [21, '21 запис'],
    [22, '22 записи'],
    [0, '0 записів'],
  ])('%i → %s', (count, text) => {
    expect(countAppointments(count)).toBe(text);
  });
});
