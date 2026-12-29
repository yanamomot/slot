import { describe, expect, it } from '@jest/globals';

import { checkPhone, formatPhone, phoneMaskRest, phoneMaxLength, typePhone } from '../phone';

describe('phone numbers', () => {
  it('reads a Ukrainian number in the ways it arrives', () => {
    const expected = { ok: true, e164: '+380990000013' };
    expect(checkPhone('099 000 00 13')).toEqual(expected);
    expect(checkPhone('0990000013')).toEqual(expected);
    expect(checkPhone('099-000-00-13')).toEqual(expected);
    expect(checkPhone('380990000013')).toEqual(expected);
    expect(checkPhone('+380 99 000 00 13')).toEqual(expected);
  });

  it('says what is wrong with a number', () => {
    expect(checkPhone('  ')).toEqual({ ok: false, problem: 'empty' });
    expect(checkPhone('099 000 05')).toEqual({ ok: false, problem: 'ukrainian_length' });
    expect(checkPhone('990000013')).toEqual({ ok: false, problem: 'ukrainian_length' });
    expect(checkPhone('999 110 00 60')).toEqual({ ok: false, problem: 'ukrainian_start' });
    expect(checkPhone('+48 512')).toEqual({ ok: false, problem: 'international' });
  });

  it('accepts a foreign number with its country code', () => {
    expect(checkPhone('+48 512 345 678')).toEqual({ ok: true, e164: '+48512345678' });
  });

  it('shows numbers the familiar way, on one line', () => {
    expect(formatPhone('+380990000013')).toBe('099\u00A0000\u00A000\u00A013');
    expect(formatPhone('+48512345678')).toBe('+48\u00A0512\u00A0345\u00A0678');
  });

  it('groups digits while they are typed', () => {
    expect(typePhone('067')).toBe('067');
    expect(typePhone('0990000')).toBe('099 000 0');
    expect(typePhone('099000001399')).toBe('099 000 00 13');
    expect(typePhone('+48 512')).toBe('+48512');
    expect(typePhone('380990000013')).toBe('099 000 00 13');
  });

  it('stops the field at a whole number, so an extra digit never shows for a moment', () => {
    expect(phoneMaxLength('067 123 45 6')).toBe('067 123 45 67'.length);
    expect(phoneMaxLength('+48512')).toBe('+'.length + 15);
    // Empty, so a whole number pasted in any form still goes in.
    expect(phoneMaxLength('')).toBeGreaterThanOrEqual('+380 (99) 000-00-13'.length);
    // A number put in by the app is never cut.
    expect(phoneMaxLength('+48 512 345 678 901')).toBe('+48 512 345 678 901'.length);
  });

  it('shows what is left to type of a Ukrainian number', () => {
    expect(phoneMaskRest('')).toBe('0__ ___ __ __');
    expect(phoneMaskRest('067 12')).toBe('_ __ __');
    expect(phoneMaskRest('067 123 45 67')).toBe('');
    // A foreign number has no one shape.
    expect(phoneMaskRest('+48')).toBe('');
  });
});
