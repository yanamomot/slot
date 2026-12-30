import { describe, expect, it } from '@jest/globals';

import { clockMaskRest, readClock, typeClock } from '../clock';

describe('a time typed by hand', () => {
  it('gets its colon after the hour', () => {
    expect(typeClock('09')).toBe('09:');
    expect(typeClock('093')).toBe('09:3');
    expect(typeClock('0930')).toBe('09:30');
    expect(typeClock('09:30')).toBe('09:30');
  });

  it('takes a deleted colon as a deleted digit of the hour', () => {
    // From "09:" a backspace leaves "09", which would get its colon back at once.
    expect(typeClock('09', '09:')).toBe('0');
  });

  it('puts a 0 before an hour that cannot have two digits', () => {
    expect(typeClock('9')).toBe('09:');
    expect(typeClock('1')).toBe('1');
    expect(typeClock('2')).toBe('2');
  });

  it('stops at four digits', () => {
    expect(typeClock('093015')).toBe('09:30');
  });

  it('reads only a whole time that exists', () => {
    expect(readClock('09:30')).toBe('09:30');
    expect(readClock('23:59')).toBe('23:59');
    expect(readClock('09:3')).toBeNull();
    expect(readClock('24:00')).toBeNull();
    expect(readClock('12:60')).toBeNull();
  });

  it('shows what is left to type', () => {
    expect(clockMaskRest('')).toBe('__:__');
    expect(clockMaskRest('09:3')).toBe('_');
    expect(clockMaskRest('09:30')).toBe('');
  });
});
