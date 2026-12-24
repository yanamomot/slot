import { describe, expect, it } from '@jest/globals';

import { countAppointments, countRecordsOf } from '../plural';
import { NBSP } from '../text';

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

describe('countRecordsOf', () => {
  it.each([
    [1, '1 запису'],
    [3, '3 записів'],
    [11, '11 записів'],
    [21, '21 запису'],
    [3100, `3${NBSP}100 записів`],
  ])('з %i → %s', (count, text) => {
    expect(countRecordsOf(count)).toBe(text);
  });
});
