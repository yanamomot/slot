import { describe, expect, it } from '@jest/globals';

import { DEMO_NOW, appointments, demoActiveCall, patients, recentCalls, rooms, services } from '@/data/demo';

import { formatCallDuration, formatCallLine, lineBanner, logBanner, noShowBanner } from '../calls';
import {
  asksBeforeLeaving,
  followPatient,
  knownPatient,
  nameAfterTyping,
  nameForNumber,
  otherPersonChosen,
  noShowCount,
  patientsOnPhone,
  peopleByPhone,
  personRecords,
  twinOf,
} from '../person';
import { demoId } from '@/data/demoIds';
import { formatPhone } from '@/format/phone';

const data = { appointments, services, rooms };
const call = (id: string) => {
  const entry = recentCalls.find((item) => item.id === id);
  if (!entry) throw new Error(id);
  return entry;
};

describe('records of a person', () => {
  it('lists visits to come first, then past ones with their mark', () => {
    const records = personRecords(data, demoId('pt-melnyk-taras'), DEMO_NOW);
    expect(records.map(({ day, label, past }) => [day, label, past])).toEqual([
      ['2026-12-24', 'Наступний', false],
      ['2026-12-08', 'Прийшов', true],
    ]);
  });

  it('marks a past visit of today by attendance, not as today', () => {
    const records = personRecords(data, demoId('pt-koval'), DEMO_NOW);
    expect(records.map(({ day, label }) => [day, label])).toEqual([
      ['2026-12-15', 'Прийшов'],
      ['2026-12-01', 'Прийшов'],
    ]);
  });

  it('keeps "Сьогодні" on a visit of today that is over but not marked yet (8.2)', () => {
    const records = personRecords(data, demoId('pt-bondar'), DEMO_NOW);
    expect(records.map(({ day, label, past }) => [day, label, past])).toEqual([
      ['2027-01-08', 'Наступний', false],
      ['2026-12-15', 'Сьогодні', true],
    ]);
  });

  it('calls a later visit of today "Сьогодні" and leaves cancelled visits out', () => {
    const later = personRecords(data, demoId('pt-honchar'), DEMO_NOW);
    expect(later.map(({ label }) => label)).toEqual(['Сьогодні']);
    const cancelled = appointments.map((item) =>
      item.patientId === demoId('pt-honchar') ? { ...item, status: 'cancelled' as const } : item,
    );
    expect(personRecords({ ...data, appointments: cancelled }, demoId('pt-honchar'), DEMO_NOW)).toEqual([]);
  });

  it('finds everyone on one number', () => {
    expect(patientsOnPhone(patients, '+380990000015').map(({ name }) => name)).toEqual([
      'Лисенко Ганна',
      'Лисенко Марко',
    ]);
    expect(patientsOnPhone(patients, '+380990000020')).toEqual([]);
  });
});

describe('noShowCount (7.2)', () => {
  it('counts only the visits marked as missed', () => {
    expect(noShowCount(appointments, demoId('pt-melnyk'))).toBe(2);
    expect(noShowCount(appointments, demoId('pt-melnyk-taras'))).toBe(0);
  });

  it('does not count a visit cancelled after it was marked', () => {
    const cancelled = appointments.map((appointment) =>
      appointment.attended === false ? { ...appointment, status: 'cancelled' as const } : appointment,
    );
    expect(noShowCount(cancelled, demoId('pt-melnyk'))).toBe(0);
  });

  it('does not count a visit not marked yet', () => {
    const unmarked = appointments.map((appointment) =>
      appointment.patientId === demoId('pt-melnyk') ? { ...appointment, attended: null } : appointment,
    );
    expect(noShowCount(unmarked, demoId('pt-melnyk'))).toBe(0);
  });
});

describe('call texts', () => {
  it('times the call on the line', () => {
    expect(formatCallDuration(demoActiveCall, DEMO_NOW)).toBe('01:24');
    expect(lineBanner(demoActiveCall, DEMO_NOW).title).toBe('Зараз на лінії\u00A0· 01:24');
  });

  it('writes a log line as the phone does', () => {
    expect(formatCallLine(call('call-2'), DEMO_NOW)).toBe('Пропущений\u00A0· 09:52');
    expect(formatCallLine(call('call-5'), DEMO_NOW)).toBe('Вхідний\u00A0· вчора 17:20');
  });

  it('says when the picked number called', () => {
    expect(logBanner(call('call-3'), DEMO_NOW).title).toBe('Дзвонили сьогодні о\u00A009:40');
    expect(logBanner(call('call-5'), DEMO_NOW).title).toBe('Дзвонили вчора о\u00A017:20');
    expect(logBanner(call('call-4'), DEMO_NOW).title).toBe('Ви дзвонили сьогодні о\u00A009:15');
  });

  it('says which missed visit is booked again (7.2)', () => {
    expect(noShowBanner('2026-12-15T08:30:00+02:00', DEMO_NOW)).toEqual({
      title: 'Повторний запис',
      subtitle: 'Не прийшов сьогодні о\u00A008:30',
    });
    expect(noShowBanner('2026-12-14T11:00:00+02:00', DEMO_NOW).subtitle).toBe('Не прийшов вчора об\u00A011:00');
  });
});

describe('a number typed by hand (row 3)', () => {
  const empty = { name: '', nameFromNumber: false, anotherPerson: false };

  it('fills the name of the person on the number', () => {
    expect(nameAfterTyping(patients, empty, '099 000 00 13')).toEqual({ name: 'Коваль Ірина', nameFromNumber: true });
  });

  it('matches a number written with the country code', () => {
    expect(nameAfterTyping(patients, empty, '+380990000013').name).toBe('Коваль Ірина');
  });

  it('fills nothing until the number is complete, or when nobody has it', () => {
    expect(nameAfterTyping(patients, empty, '099 000 05 1')).toEqual({ name: '', nameFromNumber: false });
    expect(nameAfterTyping(patients, empty, '099 000 00 20')).toEqual({ name: '', nameFromNumber: false });
  });

  it('takes the filled name back when the number changes', () => {
    const filled = { name: 'Коваль Ірина', nameFromNumber: true, anotherPerson: false };
    expect(nameAfterTyping(patients, filled, '099 000 05 1')).toEqual({ name: '', nameFromNumber: false });
  });

  it('keeps a name she typed', () => {
    const typed = { name: 'Коваль Іра', nameFromNumber: false, anotherPerson: false };
    expect(nameAfterTyping(patients, typed, '099 000 00 13')).toEqual({ name: 'Коваль Іра', nameFromNumber: false });
  });

  it('leaves the name empty when booking another person on the number', () => {
    const another = { ...empty, anotherPerson: true };
    expect(nameAfterTyping(patients, another, '099 000 00 13').name).toBe('');
  });
});

describe('several people on one number', () => {
  it('fills the name only when one person has the number', () => {
    expect(nameForNumber(patients, '+380990000013', null)).toBe('Коваль Ірина');
    expect(nameForNumber(patients, '+380990000015', 'Лисенко Ганна')).toBe('');
  });

  it('takes the contact name when nobody in the records has the number', () => {
    expect(nameForNumber(patients, '+380990000020', 'Тест Олена')).toBe('Тест Олена');
    expect(nameForNumber(patients, '+380990000020', null)).toBe('');
  });

  it('leaves a typed family number without a name', () => {
    const empty = { name: '', nameFromNumber: false, anotherPerson: false };
    expect(nameAfterTyping(patients, empty, '099 000 00 15')).toEqual({ name: '', nameFromNumber: false });
  });

  it('marks «Інша людина» only once she chose it or typed a name nobody has', () => {
    expect(otherPersonChosen(false, { name: '', otherChosen: false })).toBe(false);
    expect(otherPersonChosen(false, { name: '', otherChosen: true })).toBe(true);
    expect(otherPersonChosen(false, { name: 'Лисенко Петро', otherChosen: false })).toBe(true);
    expect(otherPersonChosen(true, { name: 'Лисенко Марко', otherChosen: true })).toBe(false);
  });
});

describe('twinOf, before the data of a patient is saved', () => {
  const [hanna, marko] = patientsOnPhone(patients, '+380990000015');
  if (!hanna || !marko) throw new Error('The demo has two on one number');

  it('finds another patient with the same name and number, however the name is written', () => {
    expect(twinOf(patients, { ...marko, name: ' лисенко  ганна ' })?.id).toBe(hanna.id);
  });

  it('is not the patient being edited, nor a namesake on another number', () => {
    expect(twinOf(patients, hanna)).toBeUndefined();
    expect(twinOf(patients, { ...marko, name: hanna.name, phoneE164: '+380990000020' })).toBeUndefined();
  });
});

describe('peopleByPhone', () => {
  it('counts the patients on each number', () => {
    const counts = peopleByPhone(patients);
    expect(counts.get('+380990000015')).toBe(2);
    expect(counts.get('+380990000013')).toBe(1);
    expect(counts.get('+380990000020')).toBeUndefined();
  });
});

describe('a person renamed from their visit card over step 1', () => {
  const koval = patients.find(({ id }) => id === demoId('pt-koval'));
  if (!koval) throw new Error('The demo has Коваль');
  const fields = { name: koval.name, phoneText: formatPhone(koval.phoneE164) };
  const renamed = patients.map((item) =>
    item.id === koval.id ? { ...item, name: 'Коваль Орина', phoneE164: '+380991112233' } : item,
  );

  it('stays the same one person for the booking, not a new one', () => {
    // Left as typed, the fields would match nobody, and saving would add a second patient.
    expect(knownPatient(fields, renamed)).toBeUndefined();
    const followed = followPatient(fields, patients, renamed);
    expect(followed).toEqual({ name: 'Коваль Орина', phoneText: formatPhone('+380991112233') });
    expect(followed && knownPatient(followed, renamed)?.id).toBe(koval.id);
  });

  it('changes nothing for another person or for fields that match nobody', () => {
    expect(followPatient(fields, patients, patients.slice())).toBeNull();
    expect(followPatient({ ...fields, name: 'Інша' }, patients, renamed)).toBeNull();
  });
});

describe('asksBeforeLeaving (step 1)', () => {
  it('asks when she typed a name or a number', () => {
    expect(asksBeforeLeaving({ typed: true, name: 'Тест Олена', phoneText: '' })).toBe(true);
    expect(asksBeforeLeaving({ typed: true, name: ' ', phoneText: '067 000' })).toBe(true);
  });

  it('does not ask for what the app filled in by itself', () => {
    expect(asksBeforeLeaving({ typed: false, name: 'Тест Олена', phoneText: '067 000 00 00' })).toBe(false);
  });

  it('does not ask once she cleared both fields', () => {
    expect(asksBeforeLeaving({ typed: true, name: '  ', phoneText: '' })).toBe(false);
  });
});
