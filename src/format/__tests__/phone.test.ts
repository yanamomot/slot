import { describe, expect, it } from '@jest/globals';

import { checkPhone, formatPhone, typePhone } from '../phone';

describe('phone numbers', () => {
  it('reads a Ukrainian number in the ways it arrives', () => {
    const expected = { ok: true, e164: '+380999110006' };
    expect(checkPhone('099 911 00 06')).toEqual(expected);
    expect(checkPhone('0999110006')).toEqual(expected);
    expect(checkPhone('099-911-00-06')).toEqual(expected);
    expect(checkPhone('380999110006')).toEqual(expected);
    expect(checkPhone('+380 99 911 00 06')).toEqual(expected);
  });

  it('says what is wrong with a number', () => {
    expect(checkPhone('  ')).toEqual({ ok: false, problem: 'empty' });
    expect(checkPhone('099 911 00')).toEqual({ ok: false, problem: 'ukrainian_length' });
    expect(checkPhone('999110006')).toEqual({ ok: false, problem: 'ukrainian_length' });
    expect(checkPhone('999 110 00 60')).toEqual({ ok: false, problem: 'ukrainian_start' });
    expect(checkPhone('+48 512')).toEqual({ ok: false, problem: 'international' });
  });

  it('accepts a foreign number with its country code', () => {
    expect(checkPhone('+48 512 345 678')).toEqual({ ok: true, e164: '+48512345678' });
  });

  it('shows numbers the familiar way, on one line', () => {
    expect(formatPhone('+380999110006')).toBe('067\u00A0214\u00A055\u00A010');
    expect(formatPhone('+48512345678')).toBe('+48\u00A0512\u00A0345\u00A0678');
  });

  it('groups digits while they are typed', () => {
    expect(typePhone('067')).toBe('067');
    expect(typePhone('0999110')).toBe('099 911 0');
    expect(typePhone('099911000699')).toBe('099 911 00 06');
    expect(typePhone('+48 512')).toBe('+48512');
    expect(typePhone('380999110006')).toBe('099 911 00 06');
  });
});
