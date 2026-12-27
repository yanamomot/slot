import { describe, expect, it } from '@jest/globals';

import * as demo from '@/data/demo';
import { formatTime } from '@/format/date';

import { parseQuery, searchPatients, visitsOf } from '../search';

const data = { ...demo, now: demo.DEMO_NOW };
const names = (text: string) => searchPatients(data, parseQuery(text)).map(({ patient }) => patient.name);

describe('parseQuery (8.1)', () => {
  it('reads letters as a name and digits as a number', () => {
    expect(parseQuery('  Бонд ')).toEqual({ kind: 'name', words: ['бонд'] });
    expect(parseQuery('063 908')).toEqual({ kind: 'phone', digits: '063908' });
    expect(parseQuery('+380 63 908')).toEqual({ kind: 'phone', digits: '063908' });
  });

  it('waits for enough digits and ignores an empty field', () => {
    expect(parseQuery('06')).toEqual({ kind: 'short' });
    expect(parseQuery('   ')).toEqual({ kind: 'none' });
  });
});

describe('searchPatients (8.1)', () => {
  it('finds everyone whose name has a word starting with the query, in any case', () => {
    expect(names('бонд')).toEqual(['Бондар Оксана Іванівна', 'Бондаренко Іван']);
    expect(names('БОНДАР ОКС')).toEqual(['Бондар Оксана Іванівна']);
  });

  it('puts a surname match before a match on a first name', () => {
    expect(names('іван')).toEqual(['Іваненко Петро', 'Бондар Оксана Іванівна', 'Бондаренко Іван']);
  });

  it('finds a number by any part of it', () => {
    expect(names('908 12')).toEqual(['Бондар Оксана Іванівна']);
    expect(names('0999110007')).toEqual(['Лисенко Ганна', 'Лисенко Марко']);
  });

  it('finds no one for a name that is not there', () => {
    expect(names('Петрук')).toEqual([]);
  });

  it('lists the visits the latest first, past ones grey and cancelled ones marked', () => {
    const [bondar] = searchPatients(data, parseQuery('Бондар Оксана'));
    const visits = visitsOf(data, bondar?.appointments ?? []).map((visit) => [
      visit.day,
      formatTime(visit.appointment.startsAt),
      visit.past,
      visit.cancelled,
    ]);
    expect(visits).toEqual([
      ['2027-01-08', '10:00', false, false],
      ['2026-12-15', '09:30', true, false],
      ['2026-12-04', '11:00', true, true],
    ]);
  });
});
