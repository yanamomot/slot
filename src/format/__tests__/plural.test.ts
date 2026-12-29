import { describe, expect, it } from '@jest/globals';

import {
  countAddons,
  countAppointments,
  countChanges,
  countPatients,
  countPeople,
  countProcedures,
  countRecordsOf,
} from '../plural';
import { NBSP } from '../text';

describe('countAppointments', () => {
  it.each([
    [1, `1${NBSP}запис`],
    [3, `3${NBSP}записи`],
    [9, `9${NBSP}записів`],
    [11, `11${NBSP}записів`],
    [21, `21${NBSP}запис`],
    [22, `22${NBSP}записи`],
    [0, `0${NBSP}записів`],
  ])('%i → %s', (count, text) => {
    expect(countAppointments(count)).toBe(text);
  });
});

describe('countRecordsOf', () => {
  it.each([
    [1, `1${NBSP}запису`],
    [3, `3${NBSP}записів`],
    [11, `11${NBSP}записів`],
    [21, `21${NBSP}запису`],
    [3100, `3${NBSP}100${NBSP}записів`],
  ])('з %i → %s', (count, text) => {
    expect(countRecordsOf(count)).toBe(text);
  });
});

describe('countProcedures', () => {
  it.each([
    [1, `1${NBSP}послуга`],
    [2, `2${NBSP}послуги`],
    [5, `5${NBSP}послуг`],
  ])('%i → %s', (count, text) => {
    expect(countProcedures(count)).toBe(text);
  });
});

describe('every count', () => {
  // A wrapped "· 2" / "доповнення" leaves the number without its word, as on a large phone font.
  it.each([
    ['countAppointments', countAppointments(9)],
    ['countProcedures', countProcedures(2)],
    ['countAddons', countAddons(2)],
    ['countPatients', countPatients(2)],
    ['countChanges', countChanges(3)],
    ['countPeople', countPeople(5)],
    ['countRecordsOf', countRecordsOf(3100)],
  ])('%s keeps the number on the line of its word', (_name, text) => {
    expect(text).not.toMatch(/\d /);
    expect(text).toMatch(new RegExp(`\\d${NBSP}\\p{L}`, 'u'));
  });
});
